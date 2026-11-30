const express = require("express");
const { HttpError, asyncHandler } = require("../lib/httpError");
const { isZip, safeBaseName } = require("../lib/fileTypes");
const { docxBufferToPdf } = require("../lib/convert");
const { upload } = require("./files");

// Converts a client-generated .docx to PDF. Never touches the files table or storage.
const buildExportRouter = ({ convertToPdf, uploadLimiter }) => {
  const router = express.Router();
  router.post(
    "/pdf",
    uploadLimiter,
    upload.single("file"),
    asyncHandler(async (req, res) => {
      if (!req.file) throw new HttpError(400, 'No file uploaded (field "file")');
      if (!isZip(req.file.buffer)) {
        throw new HttpError(415, "Export expects a Word (.docx) file");
      }
      const pdf = await docxBufferToPdf(req.file.buffer, convertToPdf);
      const name = safeBaseName((req.body && req.body.filename) || req.file.originalname);
      res.set("Content-Type", "application/pdf");
      res.set("Content-Disposition", `attachment; filename="${name}.pdf"`);
      res.send(pdf);
    }),
  );
  return router;
};

module.exports = { buildExportRouter };
