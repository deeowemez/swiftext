import fs from "fs";
import path from "path";
import { expect, Page, Route, test } from "@playwright/test";

// Runs the editor against an in-memory fake of the backend and of Firebase sign-in,
// so it needs no accounts or servers besides the frontend. Assumes the frontend's
// VITE_BACKEND_URL is http://localhost:5000 (as in frontend/.env.example).
const API = process.env.E2E_MOCK_API ?? "http://localhost:5000";
const SAMPLE = fs.readFileSync(path.join(__dirname, "fixtures", "sample.pdf"));

const b64url = (obj: object) => Buffer.from(JSON.stringify(obj)).toString("base64url");
const fakeIdToken = () =>
  `${b64url({ alg: "none", typ: "JWT" })}.${b64url({
    sub: "user-1",
    user_id: "user-1",
    email: "tester@example.com",
    exp: Math.floor(Date.now() / 1000) + 3600,
    iat: Math.floor(Date.now() / 1000),
    aud: "test",
    firebase: { sign_in_provider: "password" },
  })}.sig`;

const profile = (configID: string, configColor: string, extra: object = {}) => ({
  configID,
  label: "",
  configColor,
  color: "#000000",
  background: "",
  font: "serif",
  bold: false,
  italic: false,
  underline: false,
  strike: false,
  header: 0,
  list: "",
  indent: 0,
  align: "left",
  size: "normal",
  ...extra,
});

interface FakeBackend {
  highlightPuts: unknown[][];
  profilePuts: unknown[];
}

const setUp = async (page: Page): Promise<FakeBackend> => {
  const state: FakeBackend = { highlightPuts: [], profilePuts: [] };
  let profiles = [
    profile("default-1", "#91f3d4", { label: "Heading", header: 1 }),
    profile("default-2", "#f8ff8f", { label: "Point", list: "bullet" }),
  ];
  let saved: unknown[] = [];

  const json = (route: Route, body: unknown, status = 200) =>
    route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });

  // Firebase Auth REST endpoints used by signInWithEmailAndPassword.
  await page.route(/identitytoolkit\.googleapis\.com|securetoken\.googleapis\.com/, (route) => {
    const url = route.request().url();
    if (url.includes("accounts:lookup")) {
      return json(route, {
        users: [
          {
            localId: "user-1",
            email: "tester@example.com",
            emailVerified: true,
            providerUserInfo: [],
          },
        ],
      });
    }
    return json(route, {
      idToken: fakeIdToken(),
      access_token: fakeIdToken(),
      id_token: fakeIdToken(),
      refreshToken: "refresh",
      refresh_token: "refresh",
      expiresIn: "3600",
      expires_in: "3600",
      localId: "user-1",
      user_id: "user-1",
      email: "tester@example.com",
      registered: true,
    });
  });

  await page.route(`${API}/**`, async (route) => {
    const req = route.request();
    const { pathname } = new URL(req.url());
    const method = req.method();
    if (method === "OPTIONS") return route.fulfill({ status: 204 });
    if (pathname === "/api/me") {
      return json(route, { userID: "user-1", username: "tester", email: "tester@example.com" });
    }
    if (pathname === "/api/files" && method === "GET") {
      return json(route, [
        {
          id: 1,
          filename: "sample.pdf",
          tag: null,
          pageCount: 1,
          sizeBytes: SAMPLE.length,
          createdAt: new Date().toISOString(),
          lastModified: new Date().toISOString(),
        },
      ]);
    }
    if (pathname === "/api/files/1/content") {
      return route.fulfill({ status: 200, contentType: "application/pdf", body: SAMPLE });
    }
    if (pathname === "/api/files/1/highlights" && method === "GET") {
      return json(route, { highlights: saved, updatedAt: null });
    }
    if (pathname === "/api/files/1/highlights" && method === "PUT") {
      saved = req.postDataJSON().highlights;
      state.highlightPuts.push(saved);
      return json(route, { updatedAt: new Date().toISOString() });
    }
    if (pathname === "/api/profile" && method === "GET") return json(route, { profiles });
    if (pathname === "/api/profile" && method === "PUT") {
      const body = req.postDataJSON();
      state.profilePuts.push(body);
      profiles = body.profiles;
      return json(route, { profiles });
    }
    return json(route, { error: "Not found" }, 404);
  });

  await page.goto("/");
  await page.getByRole("banner").getByRole("button", { name: "Log in" }).click();
  const dialog = page.getByRole("dialog", { name: "Log in" });
  await dialog.getByLabel("Email").fill("tester@example.com");
  await dialog.getByLabel("Password", { exact: true }).fill("secret123");
  await dialog.getByRole("button", { name: "Log in", exact: true }).click();
  await expect(page.getByText("Hi, tester!")).toBeVisible();
  return state;
};

const outline = (page: Page) => page.locator(".ql-editor");

const highlightSampleText = async (page: Page) => {
  const span = page.locator(".textLayer span", { hasText: "Swiftext sample" }).first();
  await expect(span).toBeVisible({ timeout: 30_000 });
  const box = (await span.boundingBox())!;
  await page.mouse.move(box.x + 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.6, box.y + box.height / 2, { steps: 10 });
  await page.mouse.up();
};

test.describe("editor with a fake backend", () => {
  test("highlight, autosave, undo/redo, delete all, profiles and export", async ({ page }) => {
    const backend = await setUp(page);
    await page.goto("/edit/1");
    await expect(page.locator(".textLayer span").first()).toBeVisible({ timeout: 30_000 });

    // Opening a file must never save over it.
    await page.waitForTimeout(1500);
    expect(backend.highlightPuts).toHaveLength(0);

    await highlightSampleText(page);
    await expect(outline(page)).toContainText("Swiftext sample");
    await expect(outline(page).locator("h1")).toHaveCount(1); // first profile = Heading 1
    await expect(page.locator(".TextHighlight")).toHaveCount(1);
    await expect.poll(() => backend.highlightPuts.length, { timeout: 5000 }).toBeGreaterThan(0);
    expect(backend.highlightPuts.at(-1)).toHaveLength(1);
    await expect(page.getByText("All changes saved")).toBeVisible();

    // Undo and redo, by button and keyboard.
    const undo = page.getByRole("button", { name: /^Undo/ });
    await undo.click();
    await expect(outline(page)).not.toContainText("Swiftext sample");
    await page.keyboard.press(process.platform === "darwin" ? "Meta+Shift+Z" : "Control+Y");
    await expect(outline(page)).toContainText("Swiftext sample");

    // Delete all is undoable.
    await page.getByRole("button", { name: "Delete all highlights" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Delete all" }).click();
    await expect(outline(page)).not.toContainText("Swiftext sample");
    await expect(undo).toBeEnabled();
    await undo.click();
    await expect(outline(page)).toContainText("Swiftext sample");

    // Change the first colour's style to a bulleted list; the outline follows, and the
    // request carries no user ID.
    await page.getByRole("button", { name: "Colour profiles" }).click();
    const editor = page.getByRole("dialog", { name: "Colour profiles" });
    const card = editor.locator("fieldset").first();
    await card.getByLabel("Label").fill("Quote");
    await card.getByRole("combobox").nth(1).selectOption("0"); // Normal text
    await card.getByRole("button", { name: "Bulleted list" }).click();
    await editor.getByRole("button", { name: "Save" }).click();
    await expect(editor).toBeHidden();
    const put = backend.profilePuts.at(-1) as { profiles: Record<string, unknown>[] };
    expect(put.profiles[0].label).toBe("Quote");
    expect(put.profiles[0]).not.toHaveProperty("userID");
    await expect(outline(page).locator("h1")).toHaveCount(0);
    await expect(outline(page).locator("li")).toHaveCount(1);

    // Markdown export uses the document's name.
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Save as Markdown" }).click();
    const file = await download;
    expect(file.suggestedFilename()).toBe("sample - outline.md");
    expect(fs.readFileSync(await file.path(), "utf8")).toContain("- Swiftext sample");

    // Rearrange dialog lists the highlight.
    await page.getByRole("button", { name: "Rearrange highlights" }).click();
    await expect(page.getByRole("dialog", { name: "Rearrange highlights" })).toContainText(
      "Swiftext sample",
    );
    await page.keyboard.press("Escape");

    // Eraser: clicking the highlight deletes it.
    await page.getByRole("button", { name: /^Eraser/ }).click();
    // Each highlight is drawn once (the library drew it once per rect; see patches/).
    await expect(page.locator(".TextHighlight")).toHaveCount(1);
    await page.locator(".TextHighlight__part").first().click();
    await expect(page.locator(".TextHighlight")).toHaveCount(0);
    await expect(outline(page)).not.toContainText("Swiftext sample");
  });

  test("reloading a saved file shows its highlights without re-saving", async ({ page }) => {
    const backend = await setUp(page);
    await page.goto("/edit/1");
    await highlightSampleText(page);
    await expect.poll(() => backend.highlightPuts.length, { timeout: 5000 }).toBeGreaterThan(0);
    const puts = backend.highlightPuts.length;

    await page.reload();
    await expect(outline(page)).toContainText("Swiftext sample", { timeout: 30_000 });
    await page.waitForTimeout(1500);
    expect(backend.highlightPuts.length).toBe(puts);
  });
});
