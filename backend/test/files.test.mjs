import fs from "fs";
import path from "path";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import {
  HttpError, auth, config, createUserRow, fakeConvert, makeApp, makePdf, mockDynamo, pool, resetDb, uidOf,
} from "./helpers.mjs";

let dyn;
const app = makeApp();
let pdf;

beforeAll(async () => {
  dyn = mockDynamo();
  pdf = await makePdf(2);
});
afterAll(() => dyn.restore());
beforeEach(async () => {
  await resetDb();
  await createUserRow("alice");
  await createUserRow("bob");
});

const uploadPdf = (user = "alice", name = "notes.pdf", body = pdf, contentType = "application/pdf") =>
  request(app).post("/api/files").set(auth(user)).attach("file", body, { filename: name, contentType });

describe("upload", () => {
  it("stores a PDF under a generated name and returns the file object", async () => {
    const res = await uploadPdf();
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ filename: "notes.pdf", tag: null, pageCount: 2, sizeBytes: pdf.length });
    expect(Object.keys(res.body).sort()).toEqual(
      ["createdAt", "filename", "id", "lastModified", "pageCount", "sizeBytes", "tag"],
    );
    const { rows } = await pool.query("SELECT stored_name, userid FROM files WHERE id = $1", [res.body.id]);
    expect(rows[0].userid).toBe(uidOf("alice"));
    expect(rows[0].stored_name).toMatch(/^[0-9a-f-]{36}\.pdf$/);
    expect(fs.existsSync(path.join(config.UPLOADS_DIR, rows[0].stored_name))).toBe(true);
  });

  it("rejects a fake PDF (PDF MIME type, wrong bytes) with 415", async () => {
    const res = await uploadPdf("alice", "evil.pdf", Buffer.from("<html>not a pdf</html>"));
    expect(res.status).toBe(415);
    expect(res.body.error).toBeTypeOf("string");
    expect((await pool.query("SELECT count(*)::int AS n FROM files")).rows[0].n).toBe(0);
  });

  it("rejects a zip that isn't named .docx with 415", async () => {
    const zip = Buffer.concat([Buffer.from([0x50, 0x4b, 0x03, 0x04]), Buffer.alloc(100)]);
    const res = await uploadPdf("alice", "archive.zip", zip, "application/zip");
    expect(res.status).toBe(415);
  });

  it("rejects an oversize file with a JSON 413", async () => {
    const big = Buffer.concat([Buffer.from("%PDF-1.7\n"), Buffer.alloc(10 * 1024 * 1024 + 10)]);
    const res = await uploadPdf("alice", "big.pdf", big);
    expect(res.status).toBe(413);
    expect(res.body).toEqual({ error: "File too large (max 10 MB)" });
  });

  it("400 without a file", async () => {
    const res = await request(app).post("/api/files").set(auth("alice"));
    expect(res.status).toBe(400);
  });

  it("converts a .docx to PDF on upload", async () => {
    const docx = Buffer.concat([Buffer.from([0x50, 0x4b, 0x03, 0x04]), Buffer.alloc(200)]);
    fakeConvert.calls.length = 0;
    const res = await uploadPdf("alice", "Report.docx", docx,
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ filename: "Report.pdf", pageCount: 3 });
    expect(fakeConvert.calls).toHaveLength(1);
    expect(fs.existsSync(fakeConvert.calls[0])).toBe(false); // temp dir removed
    const content = await request(app).get(`/api/files/${res.body.id}/content`).set(auth("alice"));
    expect(content.body.subarray(0, 5).toString()).toBe("%PDF-");
  });

  it("returns 422 JSON when conversion fails", async () => {
    const failing = makeApp({
      convertToPdf: async () => {
        throw new HttpError(422, "Could not convert the document to PDF");
      },
    });
    const docx = Buffer.concat([Buffer.from([0x50, 0x4b, 0x03, 0x04]), Buffer.alloc(20)]);
    const res = await request(failing).post("/api/files").set(auth("alice"))
      .attach("file", docx, { filename: "x.docx" });
    expect(res.status).toBe(422);
    expect((await pool.query("SELECT count(*)::int AS n FROM files")).rows[0].n).toBe(0);
  });
});

describe("list, content, patch, delete", () => {
  it("lists only the caller's files, newest lastModified first", async () => {
    const a = (await uploadPdf("alice", "a.pdf")).body;
    const b = (await uploadPdf("alice", "b.pdf")).body;
    await uploadPdf("bob", "bob.pdf");
    await request(app).patch(`/api/files/${a.id}`).set(auth("alice")).send({ tag: "x" });
    const res = await request(app).get("/api/files").set(auth("alice"));
    expect(res.status).toBe(200);
    expect(res.body.map((f) => f.id)).toEqual([a.id, b.id]);
  });

  it("serves the PDF to its owner", async () => {
    const { id } = (await uploadPdf()).body;
    const res = await request(app).get(`/api/files/${id}/content`).set(auth("alice"));
    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toMatch(/application\/pdf/);
    expect(Buffer.compare(res.body, pdf)).toBe(0);
  });

  it("serves a file migrated from the old layout (uploads/<n>.pdf)", async () => {
    fs.mkdirSync(config.UPLOADS_DIR, { recursive: true });
    fs.writeFileSync(path.join(config.UPLOADS_DIR, "123.pdf"), pdf);
    const { rows } = await pool.query(
      "INSERT INTO files (userid, filename, stored_name) VALUES ($1, 'old.pdf', '123.pdf') RETURNING id",
      [uidOf("alice")],
    );
    const res = await request(app).get(`/api/files/${rows[0].id}/content`).set(auth("alice"));
    expect(res.status).toBe(200);
  });

  it("patches filename and tag and bumps lastModified", async () => {
    const f = (await uploadPdf()).body;
    const res = await request(app).patch(`/api/files/${f.id}`).set(auth("alice"))
      .send({ filename: "renamed.pdf", tag: "biology" });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ id: f.id, filename: "renamed.pdf", tag: "biology" });
    expect(new Date(res.body.lastModified) > new Date(f.lastModified)).toBe(true);
    const cleared = await request(app).patch(`/api/files/${f.id}`).set(auth("alice")).send({ tag: null });
    expect(cleared.body).toMatchObject({ filename: "renamed.pdf", tag: null });
  });

  it.each([[{}], [{ filename: "" }], [{ tag: "x".repeat(51) }], [{ filename: "x".repeat(256) }]])(
    "patch rejects %j with 400",
    async (body) => {
      const f = (await uploadPdf()).body;
      const res = await request(app).patch(`/api/files/${f.id}`).set(auth("alice")).send(body);
      expect(res.status).toBe(400);
    },
  );

  it("deletes the file, its row, its highlights and images", async () => {
    const f = (await uploadPdf()).body;
    const { rows } = await pool.query("SELECT stored_name FROM files WHERE id = $1", [f.id]);
    const imgDir = path.join(config.IMAGES_DIR, String(f.id));
    fs.mkdirSync(imgDir, { recursive: true });
    fs.writeFileSync(path.join(imgDir, "x.png"), "x");
    await request(app).put(`/api/files/${f.id}/highlights`).set(auth("alice")).send({ highlights: [] });

    const res = await request(app).delete(`/api/files/${f.id}`).set(auth("alice"));
    expect(res.status).toBe(204);
    expect(fs.existsSync(path.join(config.UPLOADS_DIR, rows[0].stored_name))).toBe(false);
    expect(fs.existsSync(imgDir)).toBe(false);
    expect((await pool.query("SELECT count(*)::int AS n FROM files")).rows[0].n).toBe(0);
    expect((await pool.query("SELECT count(*)::int AS n FROM highlights")).rows[0].n).toBe(0);
  });

  it("delete succeeds when the stored file is already gone", async () => {
    const f = (await uploadPdf()).body;
    const { rows } = await pool.query("SELECT stored_name FROM files WHERE id = $1", [f.id]);
    fs.rmSync(path.join(config.UPLOADS_DIR, rows[0].stored_name));
    const res = await request(app).delete(`/api/files/${f.id}`).set(auth("alice"));
    expect(res.status).toBe(204);
  });
});

describe("ownership", () => {
  let id;
  beforeEach(async () => {
    id = (await uploadPdf("alice")).body.id;
  });

  const cases = [
    ["content", (i) => request(app).get(`/api/files/${i}/content`)],
    ["patch", (i) => request(app).patch(`/api/files/${i}`).send({ filename: "stolen.pdf" })],
    ["delete", (i) => request(app).delete(`/api/files/${i}`)],
    ["highlights GET", (i) => request(app).get(`/api/files/${i}/highlights`)],
    ["highlights PUT", (i) => request(app).put(`/api/files/${i}/highlights`).send({ highlights: [] })],
  ];

  it.each(cases)("user B gets 404 on user A's file: %s", async (_name, call) => {
    const res = await call(id).set(auth("bob"));
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: "File not found" });
    const { rows } = await pool.query("SELECT filename FROM files WHERE id = $1", [id]);
    expect(rows[0].filename).toBe("notes.pdf");
    expect((await pool.query("SELECT count(*)::int AS n FROM highlights")).rows[0].n).toBe(0);
  });

  it.each(cases)("non-numeric or huge ids are 404: %s", async (_name, call) => {
    for (const bad of ["abc", "1.5", "99999999999", "0"]) {
      const res = await call(bad).set(auth("alice"));
      expect(res.status).toBe(404);
    }
  });
});
