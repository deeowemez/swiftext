const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const { rateLimit } = require("express-rate-limit");
const config = require("./config");
const pool = require("./db/psql");
const { describeTable } = require("./db/dynamo");
const makeRequireAuth = require("./middleware/requireAuth");
const { notFound, errorHandler } = require("./middleware/errorHandler");
const meRouter = require("./routes/me");
const profileRouter = require("./routes/profile");
const { buildFilesRouter } = require("./routes/files");
const { buildExportRouter } = require("./routes/export");

const limiter = (max, extra = {}) =>
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: max,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    handler: (req, res) => res.status(429).json({ error: "Too many requests, try again later" }),
    ...extra,
  });

// Builds the Express app without listening. Dependencies can be swapped in tests.
const createApp = ({
  verifyIdToken = (token) => require("./firebaseAdmin").verifyIdToken(token),
  convertToPdf = require("./lib/convert").convertToPdf,
  rateLimits = { api: 600, upload: 30 },
} = {}) => {
  config.ensureStorageDirs();
  const app = express();
  app.set("trust proxy", 1); // behind Render's proxy
  app.disable("x-powered-by");

  app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));

  // Only these origins may call the API (CORS_ORIGINS, comma-separated).
  app.use(
    cors({
      origin: (origin, callback) => {
        // Requests without an Origin header (curl, health checks) aren't cross-origin.
        if (!origin || config.CORS_ORIGINS.includes(origin)) {
          callback(null, true);
        } else {
          callback(null, false);
        }
      },
      methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
      allowedHeaders: ["Content-Type", "Authorization"],
      exposedHeaders: ["Content-Disposition"],
    }),
  );

  app.get("/health", async (req, res) => {
    try {
      await pool.query("SELECT 1");
      await describeTable();
      res.json({ status: "ok" });
    } catch (err) {
      console.error("Health check failed:", err.message);
      res.status(503).json({ status: "unavailable" });
    }
  });

  const noLimit = (req, res, next) => next();
  const apiLimiter = rateLimits ? limiter(rateLimits.api) : noLimit;
  // Per user, so people behind one NAT don't share the tight limit.
  const uploadLimiter = rateLimits
    ? limiter(rateLimits.upload, { keyGenerator: (req) => req.userID })
    : noLimit;

  app.use("/api", apiLimiter, makeRequireAuth(verifyIdToken));
  // Highlights carry area screenshots, so this one route gets a larger body limit.
  // It is registered before the global parser, which then skips the parsed body.
  app.put("/api/files/:id/highlights", express.json({ limit: "15mb" }));
  app.use(express.json({ limit: "1mb" }));

  app.use("/api/me", meRouter);
  app.use("/api/profile", profileRouter);
  app.use("/api/files", buildFilesRouter({ convertToPdf, uploadLimiter }));
  app.use("/api/export", buildExportRouter({ convertToPdf, uploadLimiter }));

  app.use(notFound);
  app.use(errorHandler);
  return app;
};

module.exports = { createApp };
