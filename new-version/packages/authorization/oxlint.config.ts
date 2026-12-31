import { defineConfig } from "oxlint";
import { base } from "../../oxlint.base.ts";

export default defineConfig({
  extends: [base],
  options: { typeAware: true },
  ignorePatterns: ["**/generated/**", "dist/**", "coverage/**"],
  rules: {
    "sonarjs/cognitive-complexity": ["error", 15],
    "max-lines-per-function": [
      "error",
      { max: 50, skipBlankLines: true, skipComments: true },
    ],
    "max-params": ["error", { max: 4 }],
  },
});
