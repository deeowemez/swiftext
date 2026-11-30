const { Pool } = require("pg");
require("../config");

// DATABASE_URL wins when set (tests use it); otherwise the DB_* variables.
const pool = process.env.DATABASE_URL
  ? new Pool({ connectionString: process.env.DATABASE_URL })
  : new Pool({
      user: process.env.DB_USER,
      host: process.env.DB_HOST,
      database: process.env.DB_NAME,
      password: process.env.DB_PASSWORD,
      port: Number(process.env.DB_PORT) || 5432,
    });

pool.on("error", (err) => console.error("Idle Postgres client error:", err));

module.exports = pool;
