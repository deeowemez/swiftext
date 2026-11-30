import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { auth, fakeConvert, makeApp, mockDynamo, pool, resetDb } from "./helpers.mjs";

let dyn;
beforeAll(async () => {
  await resetDb();
  dyn = mockDynamo();
});
afterAll(() => dyn.restore());

const app = makeApp();
const docx = Buffer.concat([Buffer.from([0x50, 0x4b, 0x03, 0x04]), Buffer.alloc(100)]);

describe("POST /api/export/pdf", () => {
  it("returns a PDF attachment and never creates a files row", async () => {
    fakeConvert.calls.length = 0;
    const res = await request(app)
      .post("/api/export/pdf")
      .set(auth("alice"))
      .field("filename", 'My "notes"/../x.docx')
      .attach("file", docx, { filename: "export.docx" });
    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toMatch(/application\/pdf/);
    expect(res.headers["content-disposition"]).toBe('attachment; filename="x.pdf"');
    expect(res.body.subarray(0, 5).toString()).toBe("%PDF-");
    expect((await pool.query("SELECT count(*)::int AS n FROM files")).rows[0].n).toBe(0);
    expect(fakeConvert.calls).toHaveLength(1);
  });

  it("sanitises the download name", async () => {
    const res = await request(app)
      .post("/api/export/pdf")
      .set(auth("alice"))
      .field("filename", "Résumé; draft")
      .attach("file", docx, { filename: "export.docx" });
    expect(res.headers["content-disposition"]).toBe('attachment; filename="R_sum__ draft.pdf"');
  });

  it("rejects non-zip content with 415", async () => {
    const res = await request(app)
      .post("/api/export/pdf")
      .set(auth("alice"))
      .attach("file", Buffer.from("%PDF-1.4"), { filename: "x.docx" });
    expect(res.status).toBe(415);
  });

  it("rejects an oversize file with a JSON 413", async () => {
    const big = Buffer.concat([docx, Buffer.alloc(10 * 1024 * 1024)]);
    const res = await request(app).post("/api/export/pdf").set(auth("alice"))
      .attach("file", big, { filename: "x.docx" });
    expect(res.status).toBe(413);
    expect(res.body.error).toBeTypeOf("string");
  });
});
