import { expect, test } from "@playwright/test";

test.describe("home page (signed out)", () => {
  test("shows the headline and tutorial video", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Easy-to-use");
    await expect(page.getByLabel(/Swiftext tutorial/)).toBeVisible();
  });

  test("logo links in the header and footer go home", async ({ page }) => {
    await page.goto("/privacy");
    await page
      .getByRole("banner")
      .getByRole("link", { name: /Swiftext Logo/ })
      .click();
    await expect(page).toHaveURL(/\/$/);
    await page.goto("/terms");
    await page
      .getByRole("contentinfo")
      .getByRole("link", { name: /Swiftext Logo/ })
      .click();
    await expect(page).toHaveURL(/\/$/);
  });

  test("footer links open the privacy and terms pages", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("contentinfo").getByRole("link", { name: "Privacy" }).click();
    await expect(page.getByRole("heading", { name: "Privacy" })).toBeVisible();
    await page.getByRole("contentinfo").getByRole("link", { name: "Terms of Service" }).click();
    await expect(page.getByRole("heading", { name: "Terms of Service" })).toBeVisible();
  });

  test("the files page asks a signed-out visitor to log in", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: "Try Swiftext for free" }).click();
    await expect(page.getByRole("dialog", { name: "Log in" })).toBeVisible();
  });

  test("a deep link to the editor also asks to log in, and Esc closes the dialog", async ({
    page,
  }) => {
    await page.goto("/edit/1");
    const dialog = page.getByRole("dialog", { name: "Log in" });
    await expect(dialog).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
  });

  test("the login dialog switches to sign-up and back", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("banner").getByRole("button", { name: "Log in" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Sign up" }).click();
    await expect(page.getByRole("dialog", { name: "Create an account" })).toBeVisible();
    await page.getByRole("dialog").getByRole("button", { name: "Log in" }).click();
    await expect(page.getByRole("dialog", { name: "Log in" })).toBeVisible();
  });
});
