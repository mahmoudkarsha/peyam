import { defineConfig } from "oxlint";

/**
 * The linter rules of every TypeScript app and package (docs/guide/rules/code-quality/linting.md).
 * Each app's own `oxlint.config.ts` extends them, and adds its limits and its architecture's import rules.
 */
export const base = defineConfig({
  plugins: ["typescript", "import", "node", "unicorn", "oxc"],
  jsPlugins: [
    "eslint-plugin-sonarjs",
    "eslint-plugin-check-file",
    "eslint-plugin-tsdoc",
    // oxlint has a "jsdoc" plugin of its own, without this rule.
    { name: "jsdoc-js", specifier: "eslint-plugin-jsdoc" },
  ],
  categories: { correctness: "error" },
  rules: {
    // Strict types: with "correctness", the rules of typescript-eslint's `strictTypeChecked` (QUAL-LINT-01).
    ...errors(
      "no-array-constructor",
      "no-case-declarations",
      "no-empty",
      "no-fallthrough",
      "no-prototype-builtins",
      "no-regex-spaces",
      "no-useless-constructor",
      "no-var",
      "prefer-const",
      "prefer-rest-params",
      "prefer-spread",
      "preserve-caught-error",
      "typescript/no-confusing-void-expression",
      "typescript/no-deprecated",
      "typescript/no-dynamic-delete",
      "typescript/no-empty-object-type",
      "typescript/no-explicit-any",
      "typescript/no-floating-promises",
      "typescript/no-generated-empty-object-type",
      "typescript/no-invalid-void-type",
      "typescript/no-misused-promises",
      "typescript/no-mixed-enums",
      "typescript/no-namespace",
      "typescript/no-non-null-asserted-nullish-coalescing",
      "typescript/no-non-null-assertion",
      "typescript/no-require-imports",
      "typescript/no-unnecessary-boolean-literal-compare",
      "typescript/no-unnecessary-template-expression",
      "typescript/no-unnecessary-type-arguments",
      "typescript/no-unnecessary-type-assertion",
      "typescript/no-unnecessary-type-constraint",
      "typescript/no-unnecessary-type-conversion",
      "typescript/no-unnecessary-type-parameters",
      "typescript/no-unsafe-argument",
      "typescript/no-unsafe-assignment",
      "typescript/no-unsafe-call",
      "typescript/no-unsafe-enum-assignment",
      "typescript/no-unsafe-enum-comparison",
      "typescript/no-unsafe-function-type",
      "typescript/no-unsafe-member-access",
      "typescript/no-unsafe-return",
      "typescript/only-throw-error",
      "typescript/prefer-literal-enum-member",
      "typescript/prefer-promise-reject-errors",
      "typescript/prefer-reduce-type-parameter",
      "typescript/prefer-return-this-type",
      "typescript/related-getter-setter-pairs",
      "typescript/require-await",
      "typescript/unified-signatures",
      "typescript/use-unknown-in-catch-callback-variable",
    ),
    "typescript/ban-ts-comment": ["error", { minimumDescriptionLength: 10 }],
    // An empty class with a decorator is normal in NestJS: `@Module({ … }) export class OrdersModule {}`.
    "typescript/no-extraneous-class": ["error", { allowWithDecorator: true }],
    "typescript/restrict-plus-operands": [
      "error",
      {
        allowAny: false,
        allowBoolean: false,
        allowNullish: false,
        allowNumberAndString: false,
        allowRegExp: false,
      },
    ],
    "typescript/return-await": ["error", "error-handling-correctness-only"],

    // It refuses `NestFactory.create(AppModule, { … })`, which every NestJS app has.
    "typescript/no-unsafe-class-instance-assignment": "off",

    // Security and logging (SEC-IO-08, SEC-SECRET-05, OBS-LOG-01).
    ...errors(
      "no-console",
      "no-eval",
      "no-new-func",
      "typescript/no-implied-eval",
      "node/no-process-env",
    ),

    // Files that import each other in a circle. dependency-cruiser finds circles between features (STR-DEP-04).
    ...errors("import/no-cycle"),

    // Names (STYLE-NAME-09).
    "check-file/filename-naming-convention": [
      "error",
      { "**/*.{ts,tsx}": "KEBAB_CASE" },
      { ignoreMiddleExtensions: true },
    ],
    ...errors("sonarjs/class-name", "sonarjs/variable-name"),
    "sonarjs/function-name": ["error", { format: "^[a-zA-Z][a-zA-Z0-9]*$" }],

    // Doc comments on what a file exports (DOC-CODE-08).
    "tsdoc/syntax": "error",
    "jsdoc-js/require-jsdoc": [
      "error",
      {
        publicOnly: true,
        require: { ClassDeclaration: true, FunctionDeclaration: true },
        contexts: [
          "TSInterfaceDeclaration",
          "TSTypeAliasDeclaration",
          "VariableDeclaration",
        ],
      },
    ],
  },
  overrides: [
    {
      // A describe block holds many short tests, and tests need no doc comments.
      files: ["**/*.test.{ts,tsx}", "**/test/**"],
      rules: {
        "max-lines-per-function": "off",
        "jsdoc-js/require-jsdoc": "off",
      },
    },
    {
      // A migration's name starts with its time, and one table can be long.
      files: ["**/migrations/**"],
      rules: {
        "check-file/filename-naming-convention": "off",
        "max-lines-per-function": "off",
      },
    },
    {
      // The only places that read the environment.
      files: ["**/src/config/**", "**/*.config.ts"],
      rules: { "node/no-process-env": "off" },
    },
  ],
});

/** What a React app adds to `base`. */
export const react = defineConfig({
  // "correctness" in `base` turns on all rules of jsx-a11y that find mistakes in accessibility (REACT-A11Y-08).
  plugins: ["react", "jsx-a11y"],
  rules: {
    ...errors(
      "react/rules-of-hooks",
      "react/exhaustive-deps",
      "react/no-danger",
    ),
    // It also reports good code, such as role="status", and says to use <output> instead.
    "jsx-a11y/prefer-tag-over-role": "off",
  },
  overrides: [
    // Components that shadcn wrote, and that it may write again.
    {
      files: ["**/ui/**/primitives/**"],
      rules: {
        "jsdoc-js/require-jsdoc": "off",
        // A label gets its control, and a group its input, where they are used.
        "jsx-a11y/label-has-associated-control": "off",
        "jsx-a11y/click-events-have-key-events": "off",
        "jsx-a11y/no-noninteractive-element-interactions": "off",
      },
    },
  ],
});

/** Turns rules on that need no options. */
function errors(...names: string[]): Record<string, "error"> {
  return Object.fromEntries(names.map((name) => [name, "error"]));
}
