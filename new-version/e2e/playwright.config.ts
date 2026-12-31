import { defineConfig } from "@playwright/test";
import { WEB } from "./addresses.config.ts";

export default defineConfig({
  testDir: ".",
  testMatch: "**/*.test.ts",
  testIgnore: "same-as-before/**", // they have their own config, and run on both versions while we move
  workers: 2, // the whole project runs on the same computer
  retries: 0, // a test that fails sometimes is fixed, not repeated (TEST-LVL-05c)
  reporter: "list",
  use: { baseURL: WEB, trace: "retain-on-failure" },
});
