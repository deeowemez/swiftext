const { execFile } = require("child_process");
const { randomUUID } = require("crypto");
const fs = require("fs/promises");
const os = require("os");
const path = require("path");
const { pathToFileURL } = require("url");
const { HttpError } = require("./httpError");

// Converts a document to PDF with LibreOffice and returns the output path in outDir.
// Each run gets its own LibreOffice profile, so concurrent runs don't fight over a lock.
const convertToPdf = async (inputPath, outDir) => {
  const profileDir = path.join(os.tmpdir(), `lo-${randomUUID()}`);
  const bin = process.env.LIBREOFFICE_BIN || "libreoffice";
  const args = [
    `-env:UserInstallation=${pathToFileURL(profileDir).href}`,
    "--headless",
    "--convert-to",
    "pdf",
    "--outdir",
    outDir,
    inputPath,
  ];
  const outputPath = path.join(outDir, `${path.parse(inputPath).name}.pdf`);

  try {
    await new Promise((resolve, reject) => {
      execFile(bin, args, { timeout: 60_000 }, (error, stdout, stderr) => {
        // LibreOffice prints harmless warnings on stderr; only the exit code counts.
        if (stderr) console.warn(`libreoffice stderr: ${stderr.trim()}`);
        if (error) reject(error);
        else resolve();
      });
    });
    await fs.access(outputPath);
    return outputPath;
  } catch (err) {
    console.error("PDF conversion failed:", err.message);
    throw new HttpError(422, "Could not convert the document to PDF");
  } finally {
    await fs.rm(profileDir, { recursive: true, force: true });
  }
};

module.exports = { convertToPdf };

// Converts an in-memory .docx to a PDF buffer in a temp dir that is always removed.
const docxBufferToPdf = async (buffer, convert = convertToPdf) => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "swiftext-convert-"));
  try {
    const input = path.join(dir, "input.docx");
    await fs.writeFile(input, buffer);
    const output = await convert(input, dir);
    return await fs.readFile(output);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
};

module.exports.docxBufferToPdf = docxBufferToPdf;
