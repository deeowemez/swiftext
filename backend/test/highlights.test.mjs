import fs from "fs";
import path from "path";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import {
  PNG_1PX, PNG_1PX_RED, auth, config, createUserRow, makeApp, makePdf, mockDynamo, pool, resetDb,
} from "./helpers.mjs";

let dyn;
const app = makeApp();
let fileId;

beforeAll(() => {
  dyn = mockDynamo();
});
afterAll(() => dyn.restore());
beforeEach(async () => {
  await resetDb();
  await createUserRow("alice");
  const res = await request(app).post("/api/files").set(auth("alice"))
    .attach("file", await makePdf(1), { filename: "a.pdf" });
  fileId = res.body.id;
});

const text = (id, extra = {}) => ({
  id, type: "text", position: { pageNumber: 1 }, content: { text: `t${id}` }, comment: { text: "" }, ...extra,
});
const area = (id, image) => ({ id, type: "area", position: { pageNumber: 2 }, content: { image } });
const imgDir = () => path.join(config.IMAGES_DIR, String(fileId));
const put = (body) => request(app).put(`/api/files/${fileId}/highlights`).set(auth("alice")).send(body);
const get = () => request(app).get(`/api/files/${fileId}/highlights`).set(auth("alice"));

describe("highlights", () => {
  it("a new file has no highlights: 200 with [] and updatedAt null", async () => {
    const res = await get();
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ highlights: [], updatedAt: null });
  });

  it("round-trips text and area highlights; images are files, not JSONB", async () => {
    const before = (await pool.query("SELECT last_modified FROM files WHERE id = $1", [fileId])).rows[0];
    const saved = await put({ highlights: [text("1"), area("2", PNG_1PX)] });
    expect(saved.status).toBe(200);
    expect(saved.body.updatedAt).toBeTypeOf("string");

    const row = (await pool.query("SELECT highlights FROM highlights WHERE file_id = $1", [fileId])).rows[0];
    expect(JSON.stringify(row.highlights)).not.toContain("base64");
    const ref = row.highlights[1].content.imageRef;
    expect(ref).toMatch(/^[a-f0-9]{64}\.png$/);
    expect(fs.existsSync(path.join(imgDir(), ref))).toBe(true);

    const res = await get();
    expect(res.body.highlights).toEqual([text("1"), area("2", PNG_1PX)]);
    expect(JSON.stringify(res.body)).not.toContain("imageRef");
    expect(res.body.updatedAt).toBe(saved.body.updatedAt);

    const after = (await pool.query("SELECT last_modified FROM files WHERE id = $1", [fileId])).rows[0];
    expect(after.last_modified > before.last_modified).toBe(true);
  });

  it("upserts one row per file and removes images no longer referenced", async () => {
    await put({ highlights: [area("a", PNG_1PX)] });
    const first = fs.readdirSync(imgDir());
    await put({ highlights: [area("a", PNG_1PX_RED), text("b")] });
    const second = fs.readdirSync(imgDir());
    expect(second).toHaveLength(1);
    expect(second[0]).not.toBe(first[0]);

    const rows = (await pool.query("SELECT * FROM highlights WHERE file_id = $1", [fileId])).rows;
    expect(rows).toHaveLength(1);
    expect(rows[0].highlights.map((h) => h.id)).toEqual(["a", "b"]);

    await put({ highlights: [] });
    expect(fs.readdirSync(imgDir())).toHaveLength(0);
    expect((await get()).body.highlights).toEqual([]);
  });

  it("concurrent saves still leave one row", async () => {
    await Promise.all([
      put({ highlights: [text("1")] }),
      put({ highlights: [text("2")] }),
      put({ highlights: [text("3")] }),
    ]);
    const rows = (await pool.query("SELECT * FROM highlights WHERE file_id = $1", [fileId])).rows;
    expect(rows).toHaveLength(1);
  });

  it("ignores a client-supplied imageRef (no path tricks)", async () => {
    await put({ highlights: [{ ...text("1"), content: { text: "x", imageRef: "../../uploads/x.pdf" } }] });
    const res = await get();
    expect(res.body.highlights[0].content).toEqual({ text: "x" });
  });

  it("accepts bodies over 1 MB on this route", async () => {
    const many = Array.from({ length: 4000 }, (_, i) => text(String(i), { pad: "x".repeat(300) }));
    const res = await put({ highlights: many });
    expect(res.status).toBe(200);
  });

  it.each([
    [{}],
    [{ highlights: "nope" }],
    [{ highlights: [{ id: 1, type: "text", position: {}, content: {} }] }],
    [{ highlights: [{ id: "1", type: "circle", position: {}, content: {} }] }],
    [{ highlights: [{ id: "1", type: "text", content: {} }] }],
    [{ highlights: [area("1", "data:image/png;base64,bm90IGEgcG5n")] }],
    [{ highlights: [area("1", "https://example.com/x.png")] }],
  ])("rejects invalid body %j with 400", async (body) => {
    const res = await put(body);
    expect(res.status).toBe(400);
    expect(res.body.error).toBeTypeOf("string");
  });

  it("rejects more than 5000 highlights", async () => {
    const res = await put({ highlights: Array.from({ length: 5001 }, (_, i) => text(String(i))) });
    expect(res.status).toBe(400);
  });
});
