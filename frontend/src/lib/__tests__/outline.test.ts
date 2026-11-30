import { describe, expect, it } from "vitest";
import {
  buildDelta,
  exportBaseName,
  insertInReadingOrder,
  INDICATOR,
  sortByReadingOrder,
  toMarkdown,
  toWordDelta,
} from "../outline";
import { newProfile, type CommentedHighlight, type Profile } from "../types";

const rect = (page: number, y: number, x = 10) => ({
  x1: x,
  y1: y,
  x2: x + 50,
  y2: y + 10,
  width: 600,
  height: 800,
  pageNumber: page,
});

const text = (
  id: string,
  page: number,
  y: number,
  configID = "p1",
  x = 10,
): CommentedHighlight => ({
  id,
  type: "text",
  content: { text: `text ${id}` },
  position: { boundingRect: rect(page, y, x), rects: [] },
  color: "#ff0000",
  configID,
  profileID: configID,
  comment: "",
});

const profile = (overrides: Partial<Profile> = {}): Profile => ({
  ...newProfile(),
  configID: "p1",
  ...overrides,
});

describe("reading order", () => {
  it("sorts by page, then top to bottom, then left to right", () => {
    const sorted = sortByReadingOrder([
      text("c", 2, 100),
      text("b", 1, 400),
      text("a2", 1, 100, "p1", 300),
      text("a1", 1, 100),
    ]);
    expect(sorted.map((h) => h.id)).toEqual(["a1", "a2", "b", "c"]);
  });

  it("inserts a new highlight at its place in the document", () => {
    const list = [text("a", 1, 100), text("c", 3, 100)];
    expect(insertInReadingOrder(list, text("b", 2, 50)).map((h) => h.id)).toEqual(["a", "b", "c"]);
    expect(insertInReadingOrder(list, text("d", 4, 0)).map((h) => h.id)).toEqual(["a", "c", "d"]);
  });
});

describe("buildDelta", () => {
  it("puts inline formats on the text and block formats on the newline", () => {
    const ops = buildDelta(
      [text("a", 1, 1)],
      [
        profile({
          bold: true,
          header: 2,
          list: "check",
          indent: 1,
          align: "center",
          size: "normal",
          font: "sans-serif",
        }),
      ],
      false,
    );
    expect(ops).toEqual([
      { insert: "text a", attributes: { bold: true } },
      { insert: "\n", attributes: { header: 2, list: "unchecked", indent: 1, align: "center" } },
    ]);
  });

  it("keeps area highlights whether or not they have a profile", () => {
    const area: CommentedHighlight = {
      ...text("x", 1, 1),
      type: "area",
      content: { image: "data:image/png;base64,AAA" },
    };
    for (const profiles of [[profile()], []]) {
      expect(buildDelta([area], profiles, false)[0]).toEqual({
        insert: { image: "data:image/png;base64,AAA" },
      });
    }
  });

  it("keeps text whose profile was removed, as plain text", () => {
    expect(buildDelta([text("a", 1, 1, "gone")], [profile()], false)).toEqual([
      { insert: "text a" },
      { insert: "\n" },
    ]);
  });

  it("adds the colour indicator only when asked, and Word export strips it", () => {
    const ops = buildDelta([text("a", 1, 1)], [profile({ list: "check" })], true);
    expect(ops[0].insert).toBe(INDICATOR);
    const word = toWordDelta(ops);
    expect(word.some((op) => op.insert === INDICATOR)).toBe(false);
    expect(word[1].attributes?.list).toBe("bullet");
  });
});

describe("toMarkdown", () => {
  it("renders headings, lists and inline styles", () => {
    const md = toMarkdown(
      [text("a", 1, 1, "h"), text("b", 1, 2, "l"), text("c", 1, 3, "l"), text("d", 1, 4, "x")],
      [
        profile({ configID: "h", header: 1 }),
        profile({ configID: "l", list: "bullet", bold: true }),
        profile({ configID: "x", italic: true }),
      ],
    );
    expect(md).toBe("# text a\n\n- **text b**\n- **text c**\n\n_text d_\n");
  });

  it("escapes Markdown characters in highlighted text", () => {
    const h = { ...text("a", 1, 1), content: { text: "a*b_c" } };
    expect(toMarkdown([h], [profile()])).toBe("a\\*b\\_c\n");
  });
});

describe("exportBaseName", () => {
  it("uses the document name", () => {
    expect(exportBaseName("Thesis draft.pdf")).toBe("Thesis draft - outline");
    expect(exportBaseName(undefined)).toBe("outline - outline");
    expect(exportBaseName("a/b:c.pdf")).toBe("a_b_c - outline");
  });
});
