const PDF_MAGIC = Buffer.from("%PDF-");
const ZIP_MAGIC = Buffer.from([0x50, 0x4b, 0x03, 0x04]);
const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

const startsWith = (buf, magic) =>
  Buffer.isBuffer(buf) && buf.length >= magic.length && buf.subarray(0, magic.length).equals(magic);

const isPdf = (buf) => startsWith(buf, PDF_MAGIC);
const isZip = (buf) => startsWith(buf, ZIP_MAGIC);
const isPng = (buf) => startsWith(buf, PNG_MAGIC);

// Display names: no directories, no control characters, at most 255 characters.
const cleanDisplayName = (name) => {
  const base = String(name || "")
    .split(/[/\\]/)
    .pop()
    .replace(/[\x00-\x1f\x7f]/g, "")
    .trim();
  return (base || "document").slice(0, 255);
};

// A filename that is safe inside a Content-Disposition header.
const safeBaseName = (name) => {
  const base = cleanDisplayName(name)
    .replace(/\.(docx|pdf)$/i, "")
    .replace(/[^A-Za-z0-9._ -]/g, "_")
    .trim()
    .slice(0, 100);
  return base || "export";
};

module.exports = { isPdf, isZip, isPng, cleanDisplayName, safeBaseName };
