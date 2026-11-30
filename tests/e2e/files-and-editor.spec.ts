import path from "path";
import { expect, test } from "@playwright/test";
import { credentials, logIn } from "./helpers";

const SAMPLE = path.join(__dirname, "fixtures", "sample.pdf");

// Needs the backend running and a Firebase test account (E2E_EMAIL, E2E_PASSWORD).
test.describe("files and editor (signed in)", () => {
  test.skip(!credentials(), "Set E2E_EMAIL and E2E_PASSWORD to run the signed-in tests");

  test("upload a PDF, open it, see the editor, then delete it", async ({ page }) => {
    await logIn(page);
    await page.getByRole("banner").getByRole("link", { name: "Files" }).click();
    await expect(page).toHaveURL(/\/files$/);

    const name = `e2e-${Date.now()}.pdf`;
    await page
      .getByTestId("file-input")
      .first()
      .setInputFiles({
        name,
        mimeType: "application/pdf",
        buffer: require("fs").readFileSync(SAMPLE),
      });
    const link = page.getByRole("link", { name });
    await expect(link).toBeVisible({ timeout: 30_000 });

    // Search filters without hiding the search box.
    const search = page.getByLabel("Search files");
    await search.fill("no-such-file-xyz");
    await expect(page.getByText("No files match your search.")).toBeVisible();
    await search.fill(name);
    await link.click();

    await expect(page).toHaveURL(/\/edit\/\d+$/);
    await expect(page.getByText("Swiftext sample document")).toBeVisible({ timeout: 30_000 });
    await expect(page.getByRole("toolbar", { name: "Editing tools" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Save as Word" })).toBeVisible();
    await expect(
      page
        .getByRole("button", { name: "Undo (⌘Z)" })
        .or(page.getByRole("button", { name: "Undo (Ctrl+Z)" })),
    ).toBeDisabled();

    // Reloading a deep link must still load the app.
    await page.reload();
    await expect(page.getByText("Swiftext sample document")).toBeVisible({ timeout: 30_000 });

    await page.getByRole("link", { name: "Back to files" }).click();
    await page.getByRole("button", { name: `Delete ${name}` }).click();
    await page
      .getByRole("dialog", { name: "Delete file?" })
      .getByRole("button", { name: "Delete" })
      .click();
    await expect(page.getByRole("link", { name })).toBeHidden();
  });

  test("the colour profile editor opens and Remove doesn't submit the form", async ({ page }) => {
    await logIn(page);
    await page.goto("/files");
    const first = page.locator("main ul li a").first();
    test.skip((await first.count()) === 0, "Needs at least one uploaded file");
    await first.click();
    await page.getByRole("button", { name: "Colour profiles" }).click();
    const dialog = page.getByRole("dialog", { name: "Colour profiles" });
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "Add colour" }).click();
    const cards = dialog.locator("fieldset");
    const count = await cards.count();
    await cards.last().getByRole("button", { name: "Remove" }).click();
    await expect(cards).toHaveCount(count - 1);
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "Close" }).click();
  });
});
