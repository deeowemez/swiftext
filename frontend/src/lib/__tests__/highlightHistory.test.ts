import { describe, expect, it } from "vitest";
import { HISTORY_LIMIT, historyReducer, initialHistory } from "../highlightHistory";
import type { CommentedHighlight } from "../types";

const h = (id: string) => ({ id }) as CommentedHighlight;

describe("historyReducer", () => {
  it("loading resets history and is not a user change", () => {
    const s = historyReducer(initialHistory, { type: "load", highlights: [h("a")] });
    expect(s).toEqual({ past: [], present: [h("a")], future: [], dirty: false });
  });

  it("undoes a delete-all and redoes it", () => {
    let s = historyReducer(initialHistory, { type: "load", highlights: [h("a"), h("b")] });
    s = historyReducer(s, { type: "commit", update: () => [] });
    expect(s.present).toEqual([]);
    expect(s.dirty).toBe(true);
    s = historyReducer(s, { type: "undo" });
    expect(s.present.map((x) => x.id)).toEqual(["a", "b"]);
    s = historyReducer(s, { type: "redo" });
    expect(s.present).toEqual([]);
  });

  it("a new change clears redo", () => {
    let s = historyReducer(initialHistory, { type: "commit", update: () => [h("a")] });
    s = historyReducer(s, { type: "undo" });
    s = historyReducer(s, { type: "commit", update: () => [h("b")] });
    expect(s.future).toEqual([]);
  });

  it("an update that returns the same array is not recorded", () => {
    const s = historyReducer(initialHistory, { type: "commit", update: (prev) => prev });
    expect(s).toBe(initialHistory);
  });

  it("updates see the latest state", () => {
    let s = historyReducer(initialHistory, { type: "commit", update: (p) => [...p, h("a")] });
    s = historyReducer(s, { type: "commit", update: (p) => [...p, h("b")] });
    expect(s.present.map((x) => x.id)).toEqual(["a", "b"]);
  });

  it("keeps at most HISTORY_LIMIT steps", () => {
    let s = initialHistory;
    for (let i = 0; i < HISTORY_LIMIT + 20; i++) {
      s = historyReducer(s, { type: "commit", update: (p) => [...p, h(String(i))] });
    }
    expect(s.past.length).toBe(HISTORY_LIMIT);
  });

  it("undo and redo with nothing to do change nothing", () => {
    expect(historyReducer(initialHistory, { type: "undo" })).toBe(initialHistory);
    expect(historyReducer(initialHistory, { type: "redo" })).toBe(initialHistory);
  });
});
