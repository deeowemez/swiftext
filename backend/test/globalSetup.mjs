import { createRequire } from "module";
import { TEST_DATABASE_URL } from "./testEnv.mjs";

const require = createRequire(import.meta.url);

// Starts every run from an empty schema and applies the migrations once.
export default async function setup() {
  const { Pool } = require("pg");
  const { migrate } = require("../db/migrate");
  const pool = new Pool({ connectionString: TEST_DATABASE_URL });
  try {
    await pool.query("DROP SCHEMA public CASCADE; CREATE SCHEMA public;");
    await migrate(pool, { log: () => {} });
  } finally {
    await pool.end();
  }
}
