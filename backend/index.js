const express = require("express");
const cors = require("cors");
require("dotenv").config();

const fileRoutes = require("./routes/fileRoutes");
const highlightRoutes = require("./routes/highlightRoutes");
const profileRoutes = require("./routes/profileRoutes");
const authRoutes = require("./routes/authRoutes");
const requireAuth = require("./middleware/requireAuth");

const app = express();

// Middleware
// Only these origins may call the API. Set CORS_ORIGINS to a comma-separated list in
// production; it defaults to the local Vite dev server.
const allowedOrigins = (process.env.CORS_ORIGINS || "http://localhost:5173")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      // Requests without an Origin header (curl, health checks) are not browser
      // cross-origin requests, so CORS does not apply to them.
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(null, false);
      }
    },
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    exposedHeaders: ["Content-Disposition"],
  }),
);

app.use(express.json());
// app.use(passport.initialize());
// app.use(passport.session());

// Use Routes. Everything except sign-up and login needs a verified Firebase ID token.
// Uploaded files are not served statically: they are only reachable through the
// authenticated /api/files endpoints, which check ownership.
app.use("/api/auth", authRoutes);
app.use("/api/files", requireAuth, fileRoutes);
app.use("/api/highlights", requireAuth, highlightRoutes);
app.use("/api/profile", requireAuth, profileRoutes);

// Health check route
app.get("/health", (req, res) => {
  res.status(200).send("Healthy");
});

// Add a root route for testing
app.get("/", (req, res) => {
  res.send("Hello from the backend!");
});

// Start the server
const PORT = 5000;
app.listen(PORT, "0.0.0.0", () => {
  console.log(`Backend running port:${PORT}`);
});
