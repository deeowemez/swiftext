const crypto = require("crypto");
const fs = require("fs/promises");
const path = require("path");
const { IMAGES_DIR } = require("../config");
const { HttpError } = require("./httpError");
const { isPng } = require("./fileTypes");

const DATA_URL_PREFIX = "data:image/png;base64,";
const REF_RE = /^[a-f0-9]{64}\.png$/;

const dirFor = (fileId) => path.join(IMAGES_DIR, String(Number(fileId)));

// Moves each content.image data URL into a PNG on disk and stores content.imageRef
// instead. Images are named by their SHA-256, so an unchanged image isn't rewritten on
// every autosave. Any imageRef sent by the client is dropped.
const extractImages = async (fileId, highlights) => {
  const dir = dirFor(fileId);
  const refs = new Set();
  let madeDir = false;

  const stored = [];
  for (const h of highlights) {
    const content = { ...h.content };
    delete content.imageRef;
    const image = content.image;
    delete content.image;

    if (typeof image === "string" && image.startsWith(DATA_URL_PREFIX)) {
      const buf = Buffer.from(image.slice(DATA_URL_PREFIX.length), "base64");
      if (!isPng(buf)) throw new HttpError(400, `highlight ${h.id}: content.image is not a PNG`);
      const name = `${crypto.createHash("sha256").update(buf).digest("hex")}.png`;
      if (!madeDir) {
        await fs.mkdir(dir, { recursive: true });
        madeDir = true;
      }
      try {
        await fs.writeFile(path.join(dir, name), buf, { flag: "wx" });
      } catch (err) {
        if (err.code !== "EEXIST") throw err;
      }
      content.imageRef = name;
      refs.add(name);
    } else if (image !== undefined && image !== null && image !== "") {
      throw new HttpError(400, `highlight ${h.id}: content.image must be a PNG data URL`);
    }
    stored.push({ ...h, content });
  }
  return { stored, refs };
};

const refsOf = (highlights) =>
  new Set(
    (highlights || [])
      .map((h) => h && h.content && h.content.imageRef)
      .filter((ref) => typeof ref === "string" && REF_RE.test(ref)),
  );

// Replaces content.imageRef with the image as a data URL again.
const inlineImages = async (fileId, highlights) => {
  const dir = dirFor(fileId);
  return Promise.all(
    highlights.map(async (h) => {
      const ref = h && h.content && h.content.imageRef;
      if (!ref) return h;
      const content = { ...h.content };
      delete content.imageRef;
      if (REF_RE.test(ref)) {
        try {
          const buf = await fs.readFile(path.join(dir, ref));
          content.image = DATA_URL_PREFIX + buf.toString("base64");
        } catch (err) {
          console.error(`Missing highlight image ${fileId}/${ref}:`, err.code);
        }
      }
      return { ...h, content };
    }),
  );
};

const removeUnreferenced = async (fileId, refs) => {
  const dir = dirFor(fileId);
  let names;
  try {
    names = await fs.readdir(dir);
  } catch (err) {
    if (err.code === "ENOENT") return;
    throw err;
  }
  await Promise.all(
    names.filter((n) => !refs.has(n)).map((n) => fs.rm(path.join(dir, n), { force: true })),
  );
};

const removeAllImages = (fileId) => fs.rm(dirFor(fileId), { recursive: true, force: true });

module.exports = { extractImages, inlineImages, refsOf, removeUnreferenced, removeAllImages };
