const crypto = require("crypto");
const fs = require("fs/promises");
const path = require("path");
const express = require("express");
const multer = require("multer");
const { PDFDocument } = require("pdf-lib");
const { z } = require("zod");
const pool = require("../db/psql");
const { UPLOADS_DIR, MAX_UPLOAD_BYTES } = require("../config");
const { HttpError, asyncHandler, parse } = require("../lib/httpError");
const { isPdf, isZip, cleanDisplayName } = require("../lib/fileTypes");
const { docxBufferToPdf } = require("../lib/convert");
const images = require("../lib/highlightImages");

const STORED_NAME_RE = /^[A-Za-z0-9-]+\.pdf$/;
const FILE_COLUMNS = "id, filename, tag, page_count, size_bytes, created_at, last_modified";

const toFile = (row) => ({
  id: row.id,
  filename: row.filename,
  tag: row.tag,
  pageCount: row.page_count,
  sizeBytes: row.size_bytes == null ? null : Number(row.size_bytes),
  createdAt: row.created_at,
  lastModified: row.last_modified,
});

// Anything that isn't a plain positive int4 can't be a file id: treat it as not found.
const fileIdOf = (req) => {
  const raw = req.params.id;
  const id = /^[1-9]\d{0,9}$/.test(raw) ? Number(raw) : NaN;
  if (!(id <= 2147483647)) throw new HttpError(404, "File not found");
  return id;
};

const storedPath = (storedName) => {
  if (!STORED_NAME_RE.test(storedName)) return null;
  const full = path.resolve(UPLOADS_DIR, storedName);
  return full.startsWith(UPLOADS_DIR + path.sep) ? full : null;
};

const countPages = async (buf) => {
  try {
    const doc = await PDFDocument.load(buf, { ignoreEncryption: true, updateMetadata: false });
    return doc.getPageCount();
  } catch {
    return null;
  }
};

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD_BYTES, files: 1, fields: 5 },
});

const patchSchema = z
  .object({
    filename: z.string().trim().min(1).max(255).optional(),
    tag: z.string().trim().max(50).nullable().optional(),
  })
  .refine((b) => b.filename !== undefined || b.tag !== undefined, {
    message: "nothing to update (filename or tag)",
  });

const highlightsSchema = z.object({
  highlights: z
    .array(
      z.looseObject({
        id: z.string(),
        type: z.enum(["text", "area"]),
        position: z.looseObject({}),
        content: z.looseObject({}),
      }),
    )
    .max(5000),
});

const buildFilesRouter = ({ convertToPdf, uploadLimiter }) => {
  const router = express.Router();

  router.get(
    "/",
    asyncHandler(async (req, res) => {
      const { rows } = await pool.query(
        `SELECT ${FILE_COLUMNS} FROM files WHERE userid = $1 ORDER BY last_modified DESC, id DESC`,
        [req.userID],
      );
      res.json(rows.map(toFile));
    }),
  );

  router.post(
    "/",
    uploadLimiter,
    upload.single("file"),
    asyncHandler(async (req, res) => {
      if (!req.file) throw new HttpError(400, 'No file uploaded (field "file")');
      let filename = cleanDisplayName(req.file.originalname);
      let pdf;
      // Decide by content, not by the MIME type the client claims.
      if (isPdf(req.file.buffer)) {
        pdf = req.file.buffer;
      } else if (isZip(req.file.buffer) && /\.docx$/i.test(filename)) {
        pdf = await docxBufferToPdf(req.file.buffer, convertToPdf);
        filename = filename.replace(/\.docx$/i, ".pdf");
      } else {
        throw new HttpError(415, "Only PDF and Word (.docx) files are supported");
      }

      const storedName = `${crypto.randomUUID()}.pdf`;
      const fullPath = path.join(UPLOADS_DIR, storedName);
      await fs.writeFile(fullPath, pdf, { flag: "wx" });
      try {
        const { rows } = await pool.query(
          `INSERT INTO files (userid, filename, stored_name, page_count, size_bytes)
           VALUES ($1, $2, $3, $4, $5) RETURNING ${FILE_COLUMNS}`,
          [req.userID, filename, storedName, await countPages(pdf), pdf.length],
        );
        res.status(201).json(toFile(rows[0]));
      } catch (err) {
        await fs.rm(fullPath, { force: true });
        throw err;
      }
    }),
  );

  router.get(
    "/:id/content",
    asyncHandler(async (req, res) => {
      const { rows } = await pool.query(
        "SELECT stored_name FROM files WHERE id = $1 AND userid = $2",
        [fileIdOf(req), req.userID],
      );
      const full = rows[0] && storedPath(rows[0].stored_name);
      if (!full) throw new HttpError(404, "File not found");
      try {
        await fs.access(full);
      } catch {
        throw new HttpError(404, "File not found");
      }
      res.type("application/pdf");
      res.sendFile(full);
    }),
  );

  router.patch(
    "/:id",
    asyncHandler(async (req, res) => {
      const id = fileIdOf(req);
      const body = parse(patchSchema, req.body);
      const { rows } = await pool.query(
        `UPDATE files SET
           filename = COALESCE($3, filename),
           tag = CASE WHEN $4 THEN $5 ELSE tag END,
           last_modified = now()
         WHERE id = $1 AND userid = $2
         RETURNING ${FILE_COLUMNS}`,
        [
          id,
          req.userID,
          body.filename === undefined ? null : cleanDisplayName(body.filename),
          body.tag !== undefined,
          body.tag === "" ? null : (body.tag ?? null),
        ],
      );
      if (!rows.length) throw new HttpError(404, "File not found");
      res.json(toFile(rows[0]));
    }),
  );

  router.delete(
    "/:id",
    asyncHandler(async (req, res) => {
      const id = fileIdOf(req);
      const { rows } = await pool.query(
        "SELECT stored_name FROM files WHERE id = $1 AND userid = $2",
        [id, req.userID],
      );
      if (!rows.length) throw new HttpError(404, "File not found");

      // Unlink first, so a failure never leaves an orphan file behind a deleted row.
      const full = storedPath(rows[0].stored_name);
      if (full) await fs.rm(full, { force: true });
      await images.removeAllImages(id);
      await pool.query("DELETE FROM files WHERE id = $1 AND userid = $2", [id, req.userID]);
      res.status(204).end();
    }),
  );

  router.get(
    "/:id/highlights",
    asyncHandler(async (req, res) => {
      const id = fileIdOf(req);
      const { rows } = await pool.query(
        `SELECT h.highlights, h.updated_at FROM files f
         LEFT JOIN highlights h ON h.file_id = f.id
         WHERE f.id = $1 AND f.userid = $2`,
        [id, req.userID],
      );
      if (!rows.length) throw new HttpError(404, "File not found");
      const stored = Array.isArray(rows[0].highlights) ? rows[0].highlights : [];
      res.json({
        highlights: await images.inlineImages(id, stored),
        updatedAt: rows[0].updated_at,
      });
    }),
  );

  router.put(
    "/:id/highlights",
    asyncHandler(async (req, res) => {
      const id = fileIdOf(req);
      const { highlights } = parse(highlightsSchema, req.body);

      // The row lock on files serialises saves (and image clean-up) per file.
      const client = await pool.connect();
      let updatedAt;
      try {
        await client.query("BEGIN");
        const owned = await client.query(
          "SELECT id FROM files WHERE id = $1 AND userid = $2 FOR UPDATE",
          [id, req.userID],
        );
        if (!owned.rows.length) throw new HttpError(404, "File not found");

        const { stored, refs } = await images.extractImages(id, highlights);
        const result = await client.query(
          `INSERT INTO highlights (file_id, highlights) VALUES ($1, $2)
           ON CONFLICT (file_id) DO UPDATE SET highlights = EXCLUDED.highlights, updated_at = now()
           RETURNING updated_at`,
          [id, JSON.stringify(stored)],
        );
        await client.query("UPDATE files SET last_modified = now() WHERE id = $1", [id]);
        await client.query("COMMIT");
        updatedAt = result.rows[0].updated_at;

        try {
          await images.removeUnreferenced(id, refs);
        } catch (err) {
          console.error(`Image clean-up failed for file ${id}:`, err.message);
        }
      } catch (err) {
        await client.query("ROLLBACK").catch(() => {});
        throw err;
      } finally {
        client.release();
      }
      res.json({ updatedAt });
    }),
  );

  return router;
};

module.exports = { buildFilesRouter, upload };
