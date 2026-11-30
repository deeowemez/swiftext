const config = require("./config");
const pool = require("./db/psql");
const { migrate } = require("./db/migrate");
const { createApp } = require("./app");

const main = async () => {
  config.ensureStorageDirs();
  await migrate(pool);

  const server = createApp().listen(config.PORT, "0.0.0.0", () => {
    console.log(`Backend listening on port ${config.PORT}`);
  });

  const shutdown = (signal) => {
    console.log(`${signal} received, shutting down`);
    server.close(async () => {
      await pool.end();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10_000).unref();
  };
  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
};

main().catch((err) => {
  console.error("Startup failed:", err);
  process.exit(1);
});
