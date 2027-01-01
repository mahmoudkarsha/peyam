import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // Node has EventSource only behind this switch; browsers always have it.
    testTimeout: 60_000,
    execArgv: ["--experimental-eventsource"],
    coverage: {
      provider: "v8",
      reporter: ["text", "lcovonly"],
      include: ["src/**/*.ts"],
      exclude: ["src/generated/**", "src/index.ts", "src/mocks.ts"],
    },
  },
});
