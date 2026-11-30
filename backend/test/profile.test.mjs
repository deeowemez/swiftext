import { afterEach, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import { auth, makeApp, mockDynamo, uidOf } from "./helpers.mjs";

let dyn;
beforeEach(() => {
  dyn = mockDynamo();
});
afterEach(() => dyn.restore());

const app = makeApp();
const profile = (configID, extra = {}) => ({
  configID,
  label: `L ${configID}`,
  configColor: "#AABBCC",
  color: "#000000",
  background: "",
  font: "sans-serif",
  bold: true,
  italic: false,
  underline: false,
  strike: false,
  header: 0,
  list: "bullet",
  indent: 1,
  align: "center",
  size: "normal",
  ...extra,
});
const save = (user, profiles) => request(app).put("/api/profile").set(auth(user)).send({ profiles });

describe("/api/profile", () => {
  it("seeds and returns the three defaults for a new user", async () => {
    const res = await request(app).get("/api/profile").set(auth("alice"));
    expect(res.status).toBe(200);
    expect(res.body.profiles.map((p) => [p.configID, p.label])).toEqual([
      ["default-1", "Heading"],
      ["default-2", "Subheading"],
      ["default-3", "Key point"],
    ]);
    expect(dyn.itemsOf(uidOf("alice"))).toHaveLength(3);
    expect(res.body.profiles[0]).not.toHaveProperty("userID");
  });

  it("saves in the given order, lowercases colours and deletes removed items", async () => {
    await request(app).get("/api/profile").set(auth("alice"));
    const res = await save("alice", [profile("b"), profile("a")]);
    expect(res.status).toBe(200);
    expect(res.body.profiles.map((p) => p.configID)).toEqual(["b", "a"]);
    expect(res.body.profiles[0].configColor).toBe("#aabbcc");
    expect(dyn.itemsOf(uidOf("alice")).map((i) => i.configID).sort()).toEqual(["a", "b"]);

    const got = await request(app).get("/api/profile").set(auth("alice"));
    expect(got.body.profiles).toEqual(res.body.profiles);
  });

  it("IDOR: a body naming another userID writes only under the caller and never deletes the other user's items", async () => {
    await request(app).get("/api/profile").set(auth("bob"));
    const bobBefore = dyn.itemsOf(uidOf("bob")).map((i) => ({ ...i }));

    const res = await save("alice", [
      { ...profile("default-1"), userID: uidOf("bob") },
      { ...profile("x"), userID: uidOf("bob") },
    ]);
    expect(res.status).toBe(200);
    expect(dyn.itemsOf(uidOf("alice")).map((i) => i.configID).sort()).toEqual(["default-1", "x"]);
    expect(dyn.itemsOf(uidOf("bob"))).toEqual(bobBefore);
  });

  it("rejects more than 15 profiles", async () => {
    const res = await save("alice", Array.from({ length: 16 }, (_, i) => profile(`p${i}`)));
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/15/);
    expect(dyn.itemsOf(uidOf("alice"))).toHaveLength(0);
  });

  it.each([
    ["missing field", (() => { const p = profile("a"); delete p.font; return p; })()],
    ["bad colour", profile("a", { color: "red" })],
    ["header too big", profile("a", { header: 7 })],
    ["header as string", profile("a", { header: "1" })],
    ["indent too big", profile("a", { indent: 6 })],
    ["bad list", profile("a", { list: "dash" })],
    ["bad size", profile("a", { size: "giant" })],
    ["long label", profile("a", { label: "x".repeat(41) })],
    ["empty configID", profile("")],
  ])("rejects %s with 400", async (_name, p) => {
    const res = await save("alice", [p]);
    expect(res.status).toBe(400);
    expect(res.body.error).toBeTypeOf("string");
  });

  it("rejects duplicate configIDs and a missing array", async () => {
    expect((await save("alice", [profile("a"), profile("a")])).status).toBe(400);
    expect((await request(app).put("/api/profile").set(auth("alice")).send({})).status).toBe(400);
  });

  it("coerces legacy items written by the old code", async () => {
    dyn.put({
      userID: uidOf("alice"), configID: "default-1", highlightColorProfile: "default",
      configColor: "#91F3D4", color: "#000000", background: "", font: "serif",
      bold: false, italic: true, underline: false, strike: false,
      header: "1", list: "", indent: "0", align: "left", size: "huge",
    });
    const res = await request(app).get("/api/profile").set(auth("alice"));
    expect(res.body.profiles).toEqual([
      {
        configID: "default-1", label: "", configColor: "#91f3d4", color: "#000000", background: "",
        font: "serif", bold: false, italic: true, underline: false, strike: false,
        header: 1, list: "", indent: 0, align: "left", size: "huge",
      },
    ]);
  });

  it("lets DynamoDB errors surface as 500", async () => {
    dyn.ddbMock.rejects(new Error("boom"));
    const res = await request(app).get("/api/profile").set(auth("alice"));
    expect(res.status).toBe(500);
    expect(res.body).toEqual({ error: "Internal server error" });
  });
});
