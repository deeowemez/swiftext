import { Page } from "playwright";
import { test, expect } from "@playwright/test";
import { requireEnv } from "./env";

class CreateAccount {
  page: Page;

  constructor(page: Page) {
    this.page = page;
  }

  async checkCreateAccountModalVisibility() {
    await expect(
      this.page.getByText(
        "UsernameEmailPasswordShowSign upor login withAlready have an account? Log in!",
      ),
    ).toBeVisible();
  }

  async inputSampleUsername() {
    await this.page.getByLabel("Username").click();
    await this.page.getByLabel("Username").fill(requireEnv("E2E_USERNAME"));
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

  async checkSuccessfulAccountCreationOverlayVisibility() {
    await expect(this.page.locator(".fixed").first()).toBeVisible();
  }
}

export default CreateAccount;
