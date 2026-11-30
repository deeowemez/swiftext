import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { auth, makeApp, mockDynamo, resetDb } from "./helpers.mjs";

let dyn;
beforeAll(async () => {
  await resetDb();
  dyn = mockDynamo();
});
afterAll(() => dyn.restore());

describe("authentication", () => {
  const app = makeApp();
  const routes = [
    ["get", "/api/me"],
    ["put", "/api/me"],
    ["get", "/api/files"],
    ["post", "/api/files"],
    ["get", "/api/files/1/content"],
    ["patch", "/api/files/1"],
    ["delete", "/api/files/1"],
    ["get", "/api/files/1/highlights"],
    ["put", "/api/files/1/highlights"],
    ["get", "/api/profile"],
    ["put", "/api/profile"],
    ["post", "/api/export/pdf"],
  ];

  it.each(routes)("%s %s needs a token", async (method, url) => {
    const res = await request(app)[method](url);
    expect(res.status).toBe(401);
    expect(res.body).toEqual({ error: "Authentication required" });
  });

  it.each(routes)("%s %s rejects a bad token", async (method, url) => {
    const res = await request(app)[method](url).set("Authorization", "Bearer forged");
    expect(res.status).toBe(401);
    expect(res.body).toEqual({ error: "Invalid or expired token" });
  });

  it("unknown API routes are JSON 404 once signed in", async () => {
    const res = await request(app).get("/api/nope").set(auth("alice"));
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: "Not found" });
  });

  it("malformed JSON is a JSON 400", async () => {
    const res = await request(app)
      .put("/api/me")
      .set(auth("alice"))
      .set("Content-Type", "application/json")
      .send("{nope");
    expect(res.status).toBe(400);
    expect(res.body.error).toBeTypeOf("string");
  });

  it("bodies over 1 MB are a JSON 413 on normal routes", async () => {
    const res = await request(app)
      .put("/api/profile")
      .set(auth("alice"))
      .send({ profiles: [], pad: "x".repeat(1.1 * 1024 * 1024) });
    expect(res.status).toBe(413);
    expect(res.body.error).toBeTypeOf("string");
  });
});

describe("health and rate limits", () => {
  it("/health is ok when Postgres and DynamoDB answer", async () => {
    const res = await request(makeApp()).get("/health");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: "ok" });
  });

  it("/health is 503 when DynamoDB fails", async () => {
    dyn.clientMock.rejects(new Error("down"));
    const res = await request(makeApp()).get("/health");
    expect(res.status).toBe(503);
    dyn.restore();
    dyn = mockDynamo();
  });

  it("returns 429 JSON past the API limit", async () => {
    const app = makeApp({ rateLimits: { api: 2, upload: 1 } });
    await request(app).get("/api/files").set(auth("alice"));
    await request(app).get("/api/files").set(auth("alice"));
    const res = await request(app).get("/api/files").set(auth("alice"));
    expect(res.status).toBe(429);
    expect(res.body.error).toMatch(/too many/i);
  });

  it("upload limiter is tighter and per user", async () => {
    const app = makeApp({ rateLimits: { api: 100, upload: 1 } });
    const first = await request(app).post("/api/files").set(auth("alice"));
    expect(first.status).toBe(400); // no file, but counted
    const second = await request(app).post("/api/files").set(auth("alice"));
    expect(second.status).toBe(429);
    const other = await request(app).post("/api/export/pdf").set(auth("bob"));
    expect(other.status).toBe(400);
  });
});
