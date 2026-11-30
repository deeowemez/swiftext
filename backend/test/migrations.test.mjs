import { createRequire } from "module";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { TEST_DATABASE_URL } from "./testEnv.mjs";

const require = createRequire(import.meta.url);
const { Pool } = require("pg");
const { migrate } = require("../db/migrate");

// The schema the old db/init-scripts/02_tables.sql created.
const OLD_SCHEMA = `
CREATE TABLE IF NOT EXISTS users (id SERIAL PRIMARY KEY, userID VARCHAR(255) UNIQUE NOT NULL,
  username VARCHAR(255) UNIQUE NOT NULL, email VARCHAR(255) UNIQUE NOT NULL, password VARCHAR(255) NOT NULL);
CREATE TABLE IF NOT EXISTS files (id SERIAL PRIMARY KEY, userID VARCHAR(255) NOT NULL,
  filename VARCHAR(255) NOT NULL, filepath VARCHAR(255) NOT NULL,
  last_modified TIMESTAMP DEFAULT CURRENT_TIMESTAMP, tag VARCHAR(255), mod_filepath VARCHAR(255) NOT NULL,
  CONSTRAINT fk_user FOREIGN KEY (userID) REFERENCES users (userID) ON DELETE CASCADE);
CREATE TABLE IF NOT EXISTS highlights (id SERIAL PRIMARY KEY, file_id INT NOT NULL,
  filepath VARCHAR(255) NOT NULL, highlights JSONB NOT NULL, updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_file FOREIGN KEY (file_id) REFERENCES files (id) ON DELETE CASCADE);
CREATE INDEX idx_file_userid ON files (userID);
CREATE INDEX idx_highlight_fileid ON highlights (file_id);
`;

const admin = new Pool({ connectionString: TEST_DATABASE_URL });
const urlFor = (db) => {
  const u = new URL(TEST_DATABASE_URL);
  u.pathname = `/${db}`;
  return u.toString();
};
const fresh = async (db) => {
  await admin.query(`DROP DATABASE IF EXISTS ${db}`);
  await admin.query(`CREATE DATABASE ${db}`);
  return new Pool({ connectionString: urlFor(db) });
};
const columns = async (pool, table) =>
  (await pool.query(
    "SELECT column_name, data_type, is_nullable FROM information_schema.columns WHERE table_name = $1 ORDER BY column_name",
    [table],
  )).rows;

const pools = [];
afterAll(async () => {
  for (const p of pools) await p.end();
  await admin.query("DROP DATABASE IF EXISTS swiftext_mig_empty");
  await admin.query("DROP DATABASE IF EXISTS swiftext_mig_old");
  await admin.end();
});

describe("migrations", () => {
  let empty, old;
  beforeAll(async () => {
    empty = await fresh("swiftext_mig_empty");
    old = await fresh("swiftext_mig_old");
    pools.push(empty, old);
  });

  it("apply cleanly to an empty database, and a second run is a no-op", async () => {
    await migrate(empty, { log: () => {} });
    await migrate(empty, { log: () => {} });
    const versions = (await empty.query("SELECT version FROM schema_migrations ORDER BY version")).rows;
    expect(versions.map((v) => v.version)).toEqual(["001_init.sql", "002_cleanup.sql"]);
  });

  it("migrate a database created with the old schema, keeping its data", async () => {
    await old.query(OLD_SCHEMA);
    await old.query(`INSERT INTO users (userID, username, email, password) VALUES ('u1', 'ann', 'ann@example.com', 'hash')`);
    await old.query(`INSERT INTO files (userID, filename, filepath, mod_filepath, tag)
      VALUES ('u1', 'paper.pdf', 'files/uploads/123.pdf', 'backend/files/uploads/123.pdf', 'bio')`);
    await old.query(`INSERT INTO highlights (file_id, filepath, highlights, updated_at) VALUES
      (1, 'files/uploads/123.pdf', '[{"id":"old"}]', '2025-01-01'),
      (1, 'files/uploads/123.pdf', '[{"id":"new"}]', '2025-02-01')`);

    await migrate(old, { log: () => {} });

    const users = await old.query("SELECT * FROM users");
    expect(users.rows).toEqual([{ id: 1, userid: "u1", username: "ann", email: "ann@example.com" }]);

    const files = (await old.query("SELECT * FROM files")).rows[0];
    expect(files).toMatchObject({ userid: "u1", filename: "paper.pdf", stored_name: "123.pdf", tag: "bio", page_count: null, size_bytes: null });
    expect(files).not.toHaveProperty("filepath");
    expect(files).not.toHaveProperty("mod_filepath");
    expect(files.created_at).toEqual(files.last_modified);

    const hl = (await old.query("SELECT * FROM highlights")).rows;
    expect(hl).toHaveLength(1);
    expect(hl[0].highlights).toEqual([{ id: "new" }]);
    expect(hl[0]).not.toHaveProperty("filepath");
    await expect(
      old.query("INSERT INTO highlights (file_id, highlights) VALUES (1, '[]')"),
    ).rejects.toMatchObject({ code: "23505" });
  });

  it("both paths end with the same schema", async () => {
    for (const table of ["users", "files", "highlights"]) {
      expect(await columns(old, table)).toEqual(await columns(empty, table));
    }
    const fc = await columns(empty, "files");
    expect(fc.find((c) => c.column_name === "last_modified").data_type).toBe("timestamp with time zone");
  });
});
