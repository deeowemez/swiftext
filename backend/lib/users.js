const pool = require("../db/psql");
const { HttpError } = require("./httpError");

const USERNAME_RE = /^[A-Za-z0-9_.-]{3,30}$/;

const toUser = (row) => ({ userID: row.userid, username: row.username, email: row.email });

const findUser = async (userID) => {
  const { rows } = await pool.query(
    "SELECT userid, username, email FROM users WHERE userid = $1",
    [userID],
  );
  return rows[0] ? toUser(rows[0]) : null;
};

const baseUsername = (name, email) => {
  const raw = name || (email ? email.split("@")[0] : "");
  const cleaned = String(raw).replace(/[^A-Za-z0-9_.-]/g, "").slice(0, 30);
  return cleaned.length >= 3 ? cleaned : "user";
};

// Returns the caller's row, creating it (and seeding default profiles) if missing.
// Race-safe: concurrent callers for the same uid end up with one row. The insert and the
// seeding share a transaction, so a failed seed leaves no row and the next call retries.
const provisionUser = async ({ userID, email, name }, ensureProfiles) => {
  const existing = await findUser(userID);
  if (existing) return existing;

  const base = baseUsername(name, email);
  let storedEmail = email || null;
  const client = await pool.connect();
  try {
    for (let attempt = 0; attempt < 50; attempt++) {
      const suffix =
        attempt === 0 ? "" : attempt < 20 ? String(attempt) : String(Math.floor(Math.random() * 1e6));
      const username = base.slice(0, 30 - suffix.length) + suffix;

      await client.query("BEGIN");
      try {
        const { rows } = await client.query(
          `INSERT INTO users (userid, username, email) VALUES ($1, $2, $3)
           ON CONFLICT (userid) DO NOTHING
           RETURNING userid, username, email`,
          [userID, username, storedEmail],
        );
        if (!rows.length) {
          // Another request created it first; that request seeds the profiles.
          await client.query("ROLLBACK");
          return findUser(userID);
        }
        await ensureProfiles(userID);
        await client.query("COMMIT");
        return toUser(rows[0]);
      } catch (err) {
        await client.query("ROLLBACK");
        if (err.code === "23505" && err.constraint === "users_username_key") continue;
        if (err.code === "23505" && err.constraint === "users_email_key") {
          // A different Firebase account already has this email; don't block sign-in.
          storedEmail = null;
          continue;
        }
        throw err;
      }
    }
    throw new Error("Could not find a free username");
  } finally {
    client.release();
  }
};

const setUsername = async (userID, username) => {
  try {
    const { rows } = await pool.query(
      "UPDATE users SET username = $1 WHERE userid = $2 RETURNING userid, username, email",
      [username, userID],
    );
    return rows[0] ? toUser(rows[0]) : null;
  } catch (err) {
    if (err.code === "23505" && err.constraint === "users_username_key") {
      throw new HttpError(409, "Username already taken");
    }
    throw err;
  }
};

module.exports = { USERNAME_RE, provisionUser, setUsername, findUser, baseUsername };
