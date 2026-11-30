import { defineConfig, devices } from "@playwright/test";

const baseURL = process.env.E2E_BASE_URL ?? "http://localhost:5173";

// End-to-end tests drive the real frontend. Tests that need an account (and so a
// running backend and a Firebase test user) are skipped unless E2E_EMAIL and
// E2E_PASSWORD are set. See tests/e2e/README.md.
export default defineConfig({
  testDir: "./tests/e2e",
  // A cold Vite dev server pre-bundles dependencies on first load, which can take a while.
  timeout: 60_000,
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: 1,
  reporter: process.env.CI ? "list" : "html",
  use: {
    baseURL,
    trace: "on-first-retry",
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "firefox", use: { ...devices["Desktop Firefox"] } },
    { name: "webkit", use: { ...devices["Desktop Safari"] } },
  ],
  // Starts the Vite dev server unless one is already running (or E2E_BASE_URL points
  // somewhere else).
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command: "npm --prefix frontend run dev -- --port 5173 --strictPort",
        url: baseURL,
        reuseExistingServer: !process.env.CI,
        timeout: 60_000,
      },
});
