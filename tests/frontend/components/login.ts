import { Page } from "playwright";
import { test, expect } from "@playwright/test";
import { requireEnv } from "./env";

class Login {
  page: Page;

  constructor(page: Page) {
    this.page = page;
  }

  async checkLoginModalVisibility() {
    await expect(this.page.getByText("EmailPasswordShowLoginor")).toBeVisible();
  }

  async inputSampleEmail() {
    await this.page.getByLabel("Email").click();
    await this.page.getByLabel("Email").fill(requireEnv("E2E_EMAIL"));
  }

  async inputSamplePassword() {
    await this.page.getByLabel("Password").click();
    await this.page.getByLabel("Password").fill(requireEnv("E2E_PASSWORD"));
    await this.page.getByRole("button", { name: "Show" }).click();
  }

  async clickLoginButton() {
    await this.page.getByRole("button", { name: "Login" }).click();
  }

  async checkLoginSuccessfulOverlayVisibility() {
    await this.page.waitForTimeout(100);
    await expect(this.page.locator(".fixed").first()).toBeVisible();
  }
}

export default Login;
