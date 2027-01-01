import { defineConfig } from "oxlint";
import { base, react } from "../../oxlint.base.ts";
import { designRules } from "./oxlint.design.ts";

const sameFeature = { feature: "{{from.element.captured.feature}}" };
const own = (type: string) => ({ element: { type, captured: sameFeature } });
// The ways to the API. The last two are the generated package of a monorepo.
const HTTP_CLIENTS = [
  "axios",
  "better-auth/*",
  "@/shared/http",
  "@/shared/http/*",
  "@*/sdk-*",
  "@*/sdk-*/*",
];

export default defineConfig({
  extends: [base, react, designRules("../../packages/ui/src")],
  options: { typeAware: true },
  ignorePatterns: ["coverage/**", "dist/**", "public/**"],
  jsPlugins: ["eslint-plugin-boundaries"],
  settings: {
    // Without this, no import of a TypeScript file is found, and nothing is ever reported.
    "import/resolver": { typescript: { alwaysTryTypes: true } },
    "boundaries/elements": [
      {
        type: "presentation",
        pattern: "src/features/*/presentation",
        capture: ["feature"],
      },
      { type: "data", pattern: "src/features/*/data", capture: ["feature"] },
      {
        type: "domain",
        pattern: "src/features/*/domain",
        capture: ["feature"],
      },
      { type: "entry", pattern: "src/features/*", capture: ["feature"] },
      { type: "shared", pattern: "src/shared" },
      { type: "app", pattern: "src/app" },
    ],
  },
  rules: {
    "sonarjs/cognitive-complexity": ["error", 15],
    "max-lines-per-function": [
      "error",
      { max: 50, skipBlankLines: true, skipComments: true },
    ],
    "max-params": ["error", { max: 4 }],
    "boundaries/dependencies": [
      "error",
      {
        default: "disallow",
        policies: [
          {
            from: { element: { type: "presentation" } },
            allow: {
              to: [
                own("presentation"),
                own("data"),
                own("domain"),
                { element: { type: "entry" } },
              ],
            },
          },
          {
            from: { element: { type: "data" } },
            allow: {
              to: [own("data"), own("domain"), { element: { type: "entry" } }],
            },
          },
          {
            from: { element: { type: "domain" } },
            allow: { to: [own("domain")] },
          },
          {
            from: { element: { type: "entry" } },
            allow: {
              to: [
                own("presentation"),
                own("data"),
                own("domain"),
                { element: { type: "entry" } },
              ],
            },
          },
          {
            from: {
              element: {
                type: [
                  "presentation",
                  "data",
                  "domain",
                  "entry",
                  "shared",
                  "app",
                ],
              },
            },
            allow: { to: { element: { type: "shared" } } },
          },
          {
            from: { element: { type: "app" } },
            allow: { to: { element: { type: ["entry", "app"] } } },
          },
        ],
      },
    ],
  },
  overrides: [
    {
      files: ["src/features/*/domain/**/*.{ts,tsx}"],
      rules: {
        "no-restricted-imports": [
          "error",
          { patterns: ["react", "react-dom", "@tanstack/*", ...HTTP_CLIENTS] },
        ],
      },
    },
    {
      files: ["src/features/*/presentation/**/*.{ts,tsx}"],
      rules: { "no-restricted-imports": ["error", { patterns: HTTP_CLIENTS }] },
    },
  ],
});
