import { defineConfig } from "oxlint";
import { base, react } from "../../oxlint.base.ts";
import { designRules } from "./oxlint.design.ts";

export default defineConfig({
  extends: [base, react, designRules("src")],
  options: { typeAware: true },
  ignorePatterns: ["coverage/**"],
  rules: {
    "sonarjs/cognitive-complexity": ["error", 15],
    "max-lines-per-function": [
      "error",
      { max: 50, skipBlankLines: true, skipComments: true },
    ],
    "max-params": ["error", { max: 4 }],
  },
  overrides: [
    // The folder with theme.css decides how things look (UI-04); the shared rules name it as it lies inside an app.
    {
      files: ["src/**"],
      rules: { "design/no-restyling": "off" },
    },
    // UI-SHADCN-03c. The shared config names the folder as it lies inside an app, so it is named again here.
    {
      files: ["src/primitives/**"],
      rules: {
        "jsdoc-js/require-jsdoc": "off",
        "jsx-a11y/label-has-associated-control": "off",
        "jsx-a11y/click-events-have-key-events": "off",
        "jsx-a11y/no-noninteractive-element-interactions": "off",
      },
    },
  ],
});
