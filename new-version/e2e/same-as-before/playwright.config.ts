// Only these tests, without a browser. `E2E_VERSION` says which version they ask (old, later new).
import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: ".",
  testMatch: "*.test.ts",
  // They wait more than they compute: the version under test does the work.
  workers: 6,
  fullyParallel: true,
  retries: 0,
  timeout: 40_000,
  reporter: "list",
  outputDir: ".run/test-results",
});
