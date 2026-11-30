import fs from "fs";
import os from "os";
import path from "path";
import { createRequire } from "module";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const require = createRequire(import.meta.url);
const { convertToPdf, docxBufferToPdf } = require("../lib/convert");

// A stand-in "libreoffice" script: logs its args, prints to stderr, writes the output.
let dir, bin, argsLog;
beforeAll(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "swiftext-lo-"));
  bin = path.join(dir, "fake-soffice");
  argsLog = path.join(dir, "args.txt");
  fs.writeFileSync(
    bin,
    `#!/bin/sh
printf '%s\\n' "$@" > "${argsLog}"
echo "warning: harmless noise" >&2
[ -n "$FAKE_LO_FAIL" ] && exit 1
[ -n "$FAKE_LO_NO_OUTPUT" ] && exit 0
outdir=""; prev=""
for a in "$@"; do [ "$prev" = "--outdir" ] && outdir="$a"; prev="$a"; last="$a"; done
name=$(basename "$last"); name="\${name%.*}"
printf '%%PDF-1.4 fake' > "$outdir/$name.pdf"
`,
  );
  fs.chmodSync(bin, 0o755);
  process.env.LIBREOFFICE_BIN = bin;
});
afterAll(() => {
  delete process.env.LIBREOFFICE_BIN;
  fs.rmSync(dir, { recursive: true, force: true });
});

describe("LibreOffice conversion helper", () => {
  it("succeeds despite stderr output, with its own profile dir that is cleaned up", async () => {
    const input = path.join(dir, "doc.docx");
    fs.writeFileSync(input, "PK");
    const out = await convertToPdf(input, dir);
    expect(out).toBe(path.join(dir, "doc.pdf"));
    const args = fs.readFileSync(argsLog, "utf8").trim().split("\n");
    expect(args[0]).toMatch(/^-env:UserInstallation=file:\/\/.*lo-[0-9a-f-]{36}$/);
    expect(args.slice(1)).toEqual(["--headless", "--convert-to", "pdf", "--outdir", dir, input]);
    const profile = new URL(args[0].split("=")[1]).pathname;
    expect(fs.existsSync(profile)).toBe(false);
  });

  it("fails with 422 on a non-zero exit", async () => {
    process.env.FAKE_LO_FAIL = "1";
    try {
      await expect(convertToPdf(path.join(dir, "a.docx"), dir)).rejects.toMatchObject({ status: 422 });
    } finally {
      delete process.env.FAKE_LO_FAIL;
    }
  });

  it("fails with 422 when no output file appears", async () => {
    process.env.FAKE_LO_NO_OUTPUT = "1";
    try {
      await expect(convertToPdf(path.join(dir, "missing.docx"), dir)).rejects.toMatchObject({ status: 422 });
    } finally {
      delete process.env.FAKE_LO_NO_OUTPUT;
    }
  });

  it("docxBufferToPdf returns the bytes and removes its temp dir", async () => {
    const before = fs.readdirSync(os.tmpdir()).filter((n) => n.startsWith("swiftext-convert-"));
    const pdf = await docxBufferToPdf(Buffer.from("PK\x03\x04"));
    expect(pdf.toString()).toBe("%PDF-1.4 fake");
    const after = fs.readdirSync(os.tmpdir()).filter((n) => n.startsWith("swiftext-convert-"));
    expect(after).toEqual(before);
  });
});
