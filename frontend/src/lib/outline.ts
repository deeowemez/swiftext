import type { CommentedHighlight, Profile } from "./types";

// ---------- Reading order ----------

// Position on the page as fractions, so highlights made at different zoom levels
// compare correctly: page first, then top to bottom, then left to right.
const readingKey = (h: CommentedHighlight): [number, number, number] => {
  const r = h.position.boundingRect;
  return [r.pageNumber, r.height ? r.y1 / r.height : r.y1, r.width ? r.x1 / r.width : r.x1];
};

export const compareReadingOrder = (a: CommentedHighlight, b: CommentedHighlight) => {
  const ka = readingKey(a);
  const kb = readingKey(b);
  for (let i = 0; i < 3; i++) {
    // Treat lines within half a percent of the page height as the same line.
    const tolerance = i === 1 ? 0.005 : 0;
    if (Math.abs(ka[i] - kb[i]) > tolerance) return ka[i] - kb[i];
  }
  return 0;
};

export const sortByReadingOrder = (highlights: CommentedHighlight[]) =>
  [...highlights].sort(compareReadingOrder);

// New highlights go before the first one that comes after them on the page, so the
// outline follows the document by default and a manual rearrangement is kept.
export const insertInReadingOrder = (
  highlights: CommentedHighlight[],
  highlight: CommentedHighlight,
) => {
  const index = highlights.findIndex((h) => compareReadingOrder(h, highlight) > 0);
  if (index === -1) return [...highlights, highlight];
  return [...highlights.slice(0, index), highlight, ...highlights.slice(index)];
};

// ---------- Quill delta for the preview and Word export ----------

export const INDICATOR = "❚ ";

type Attributes = Record<string, string | number | boolean>;
export interface DeltaOp {
  insert: string | { image: string };
  attributes?: Attributes;
}

const inlineAttributes = (p: Profile): Attributes => {
  const a: Attributes = {};
  if (p.bold) a.bold = true;
  if (p.italic) a.italic = true;
  if (p.underline) a.underline = true;
  if (p.strike) a.strike = true;
  if (p.color && p.color !== "#000000") a.color = p.color;
  if (p.background) a.background = p.background;
  // Quill's default font is sans serif and its default size is "normal": both are
  // expressed by leaving the attribute out.
  if (p.font !== "sans-serif") a.font = p.font;
  if (p.size !== "normal") a.size = p.size;
  return a;
};

// Block formats belong on the newline that ends the line, not on the text.
const blockAttributes = (p: Profile): Attributes => {
  const a: Attributes = {};
  if (p.header > 0) a.header = p.header;
  if (p.list) a.list = p.list === "check" ? "unchecked" : p.list;
  if (p.indent > 0) a.indent = p.indent;
  if (p.align !== "left") a.align = p.align;
  return a;
};

const line = (text: string, inline: Attributes, block: Attributes): DeltaOp[] => [
  Object.keys(inline).length ? { insert: text, attributes: inline } : { insert: text },
  Object.keys(block).length ? { insert: "\n", attributes: block } : { insert: "\n" },
];

export const buildDelta = (
  highlights: CommentedHighlight[],
  profiles: Profile[],
  showIndicator: boolean,
): DeltaOp[] => {
  const byId = new Map(profiles.map((p) => [p.configID, p]));
  return highlights.flatMap((h): DeltaOp[] => {
    const profile = byId.get(h.configID);

    if (h.type === "area") {
      if (!h.content?.image) return [];
      const align = profile?.align && profile.align !== "left" ? profile.align : null;
      return [
        { insert: { image: h.content.image } },
        align ? { insert: "\n", attributes: { align } } : { insert: "\n" },
      ];
    }

    const text = (h.content?.text ?? "").replace(/\s*\n\s*/g, " ").trim();
    if (!text) return [];
    // A highlight whose profile was removed stays in the outline as plain text.
    const inline = profile ? inlineAttributes(profile) : {};
    const block = profile ? blockAttributes(profile) : {};
    const ops = line(text, inline, block);
    if (showIndicator) {
      ops.unshift({ insert: INDICATOR, attributes: { color: h.color || "#999999", bold: true } });
    }
    return ops;
  });
};

// quill-to-word understands bullet and ordered lists only.
export const toWordDelta = (ops: DeltaOp[]): DeltaOp[] =>
  ops
    .filter((op) => op.insert !== INDICATOR)
    .map((op) =>
      op.attributes?.list === "checked" || op.attributes?.list === "unchecked"
        ? { ...op, attributes: { ...op.attributes, list: "bullet" } }
        : op,
    );

// ---------- Markdown ----------

const escapeMarkdown = (text: string) => text.replace(/([\\`*_[\]#<>|~])/g, "\\$1");

export const toMarkdown = (highlights: CommentedHighlight[], profiles: Profile[]): string => {
  const byId = new Map(profiles.map((p) => [p.configID, p]));
  const lines: { text: string; list: boolean }[] = [];

  for (const h of highlights) {
    const profile = byId.get(h.configID);
    if (h.type === "area") {
      if (h.content?.image)
        lines.push({ text: `![Area highlight](${h.content.image})`, list: false });
      continue;
    }
    let text = escapeMarkdown((h.content?.text ?? "").replace(/\s*\n\s*/g, " ").trim());
    if (!text) continue;
    if (profile) {
      if (profile.strike) text = `~~${text}~~`;
      if (profile.italic) text = `_${text}_`;
      if (profile.bold && profile.header === 0) text = `**${text}**`;
      if (profile.underline) text = `<u>${text}</u>`;
      if (profile.header > 0) {
        lines.push({ text: `${"#".repeat(profile.header)} ${text}`, list: false });
        continue;
      }
      if (profile.list) {
        const marker = profile.list === "ordered" ? "1." : profile.list === "check" ? "- [ ]" : "-";
        lines.push({ text: `${"  ".repeat(profile.indent)}${marker} ${text}`, list: true });
        continue;
      }
    }
    lines.push({ text, list: false });
  }

  // Consecutive list items stay together; everything else is its own paragraph.
  return (
    lines
      .map((l, i) => (i > 0 && !(l.list && lines[i - 1].list) ? `\n${l.text}` : l.text))
      .join("\n") + "\n"
  );
};

// ---------- Export file names ----------

export const exportBaseName = (filename: string | undefined) => {
  const base = (filename ?? "outline").replace(/\.[^.]+$/, "").trim() || "outline";
  return `${base.replace(/[\\/:*?"<>|]+/g, "_")} - outline`;
};
