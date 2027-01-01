import swc from "unplugin-swc";
import { defineConfig } from "vitest/config";

/** Copied from the guide and not changed (TEST-COV-02). */
const FROM_THE_GUIDE = [
  "src/shared/running/**",
  "src/shared/logging/safe-error.ts",
  "src/shared/database/*unit-of-work.ts",
];

export default defineConfig({
  resolve: { tsconfigPaths: true },
  plugins: [swc.vite({ module: { type: "es6" } })],
  test: {
    root: "./",
    include: [
      "src/**/*.test.ts",
      "test/support/**/*.test.ts",
      "test/integration/**/*.int.test.ts",
    ],
    globalSetup: ["./test/support/containers.ts"],
    setupFiles: [
      "./test/support/environment.ts",
      "./test/support/no-jobs-left.ts",
    ],
    // Each has a database of its own, made before the tests start.
    maxWorkers: 3,
    hookTimeout: 60_000,
    testTimeout: 15_000,
    coverage: {
      provider: "v8",
      reporter: ["text", "lcovonly"],
      include: ["src/**/*.{ts,tsx}"],
      exclude: [
        "src/**/generated/**",
        "src/main.ts",
        "src/instrumentation.ts",
        "src/**/*.module.ts",
        "src/config/**",
        "src/db/**",
        ...FROM_THE_GUIDE,
      ],
    },
  },
});
