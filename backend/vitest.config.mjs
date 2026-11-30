import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["test/**/*.test.mjs"],
    globalSetup: ["test/globalSetup.mjs"],
    setupFiles: ["test/setupEnv.mjs"],
    // All files share one Postgres database.
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
});
