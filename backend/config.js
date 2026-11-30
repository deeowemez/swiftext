const fs = require("fs");
const path = require("path");
require("dotenv").config({ quiet: true });

const STORAGE_ROOT = path.resolve(process.env.STORAGE_PATH || "files");
const UPLOADS_DIR = path.join(STORAGE_ROOT, "uploads");
const IMAGES_DIR = path.join(STORAGE_ROOT, "images");

const ensureStorageDirs = () => {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  fs.mkdirSync(IMAGES_DIR, { recursive: true });
};

module.exports = {
  PORT: Number(process.env.PORT) || 5000,
  STORAGE_ROOT,
  UPLOADS_DIR,
  IMAGES_DIR,
  ensureStorageDirs,
  CORS_ORIGINS: (process.env.CORS_ORIGINS || "http://localhost:5173")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),
  PROFILE_TABLE: "HighlightColorProfiles",
  MAX_UPLOAD_BYTES: 10 * 1024 * 1024,
};
