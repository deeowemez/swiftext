import { afterEach, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import { auth, makeApp, mockDynamo, pool, resetDb, uidOf } from "./helpers.mjs";

let dyn;
beforeEach(async () => {
  await resetDb();
  dyn = mockDynamo();
});
afterEach(() => dyn.restore());

const app = makeApp();
const userRows = async (uid) =>
  (await pool.query("SELECT * FROM users WHERE userid = $1", [uid])).rows;

describe("/api/me", () => {
  it("provisions the user once, from the token, and seeds 3 default profiles", async () => {
    const first = await request(app).get("/api/me").set(auth("alice"));
    expect(first.status).toBe(200);
    expect(first.body).toEqual({ userID: uidOf("alice"), username: "alice", email: "alice@example.com" });

    const second = await request(app).get("/api/me").set(auth("alice"));
    expect(second.body).toEqual(first.body);
    expect(await userRows(uidOf("alice"))).toHaveLength(1);
    expect(dyn.itemsOf(uidOf("alice"))).toHaveLength(3);
    expect(Object.keys((await userRows(uidOf("alice")))[0])).not.toContain("password");
  });

  it("makes a clashing username unique with a numeric suffix", async () => {
    await pool.query("INSERT INTO users (userid, username, email) VALUES ('other', 'alice', 'x@example.com')");
    const res = await request(app).get("/api/me").set(auth("alice"));
    expect(res.body.username).toBe("alice1");
  });

  it("does not swallow a seeding failure, and retries next time", async () => {
    dyn.ddbMock.rejects(new Error("dynamo down"));
    const res = await request(app).get("/api/me").set(auth("alice"));
    expect(res.status).toBe(500);
    expect(await userRows(uidOf("alice"))).toHaveLength(0);

    dyn.restore();
    dyn = mockDynamo();
    const retry = await request(app).get("/api/me").set(auth("alice"));
    expect(retry.status).toBe(200);
    expect(dyn.itemsOf(uidOf("alice"))).toHaveLength(3);
  });

  it("PUT sets the username, creating the row if missing", async () => {
    const res = await request(app).put("/api/me").set(auth("alice")).send({ username: "Alice_01" });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ userID: uidOf("alice"), username: "Alice_01", email: "alice@example.com" });
    expect(dyn.itemsOf(uidOf("alice"))).toHaveLength(3);
  });

  it("PUT returns 409 when the username is taken", async () => {
    await request(app).put("/api/me").set(auth("alice")).send({ username: "taken" });
    const res = await request(app).put("/api/me").set(auth("bob")).send({ username: "taken" });
    expect(res.status).toBe(409);
    expect(res.body).toEqual({ error: "Username already taken" });
  });

  it.each([["ab"], ["a".repeat(31)], ["has space"], ["semi;colon"], [42]])(
    "PUT rejects username %s with 400",
    async (username) => {
      const res = await request(app).put("/api/me").set(auth("alice")).send({ username });
      expect(res.status).toBe(400);
      expect(res.body.error).toBeTypeOf("string");
    },
  );

  it("concurrent GET and PUT right after sign-up end with one row, the PUT's username and 3 profiles", async () => {
    dyn.restore();
    dyn = mockDynamo({ delayMs: 100 }); // widen the race window
    const [get, put] = await Promise.all([
      request(app).get("/api/me").set(auth("carol")),
      request(app).put("/api/me").set(auth("carol")).send({ username: "carol_chosen" }),
    ]);
    expect(get.status).toBe(200);
    expect(put.status).toBe(200);
    expect(put.body.username).toBe("carol_chosen");
    const rows = await userRows(uidOf("carol"));
    expect(rows).toHaveLength(1);
    expect(rows[0].username).toBe("carol_chosen");
    expect(dyn.itemsOf(uidOf("carol"))).toHaveLength(3);
  });
});
