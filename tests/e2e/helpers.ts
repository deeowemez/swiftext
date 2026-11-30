import { expect, Page } from "@playwright/test";

export const credentials = () => {
  const email = process.env.E2E_EMAIL;
  const password = process.env.E2E_PASSWORD;
  return email && password ? { email, password } : null;
};

export const logIn = async (page: Page) => {
  const creds = credentials();
  if (!creds) throw new Error("Set E2E_EMAIL and E2E_PASSWORD");
  await page.goto("/");
  await page.getByRole("banner").getByRole("button", { name: "Log in" }).click();
  const dialog = page.getByRole("dialog", { name: "Log in" });
  await dialog.getByLabel("Email").fill(creds.email);
  await dialog.getByLabel("Password", { exact: true }).fill(creds.password);
  await dialog.getByRole("button", { name: "Log in", exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("button", { name: "Log out" })).toBeVisible();
};
