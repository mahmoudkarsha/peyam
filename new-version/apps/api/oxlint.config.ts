import { defineConfig } from "oxlint";
import { base } from "../../oxlint.base.ts"; // QUAL-LINT-01

/** The areas in their order (docs/architecture.md). An area asks only those before it. The other way round it hears an event. */
const AREAS = [
  "organizations",
  "authentication",
  "chat",
  "calls",
  "operations",
];

const F = "src/contexts/*/features/*";
const sameContext = { context: "{{from.element.captured.context}}" };
const sameFeature = {
  ...sameContext,
  feature: "{{from.element.captured.feature}}",
};
const own = (type: string) => ({ element: { type, captured: sameFeature } });
const sameAdapter = (type: string) => ({
  element: {
    type,
    captured: {
      ...sameFeature,
      adapter: "{{from.element.captured.adapter}}",
    },
  },
});
const inContext = (type: string) => ({
  element: { type, captured: sameContext },
});

/** Which areas an area may ask: only its driven adapters do, and the modules, which import theirs so that Nest can inject it. */
const asking = AREAS.slice(1).map((area, index) => ({
  from: {
    element: {
      type: ["driven", "entry", "context"],
      captured: { context: area },
    },
  },
  allow: {
    to: AREAS.slice(0, index + 1).map((context) => ({
      element: { type: "context", captured: { context } },
    })),
  },
}));

/** Which areas an area may hear: those that it may ask, through the types of their events. */
const hearing = asking.map(({ from, allow }) => ({
  from: {
    element: {
      type: "driving",
      captured: { ...from.element.captured, adapter: "events" },
    },
  },
  allow,
}));

export default defineConfig({
  extends: [base],
  options: { typeAware: true },
  ignorePatterns: ["**/generated/**"],
  jsPlugins: ["eslint-plugin-boundaries"],
  settings: {
    // Without this, no import of a TypeScript file is found, and nothing is ever reported.
    "import/resolver": { typescript: { alwaysTryTypes: true } },
    "boundaries/elements": [
      {
        type: "domain",
        pattern: `${F}/domain`,
        capture: ["context", "feature"],
      },
      {
        type: "application",
        pattern: `${F}/application`,
        capture: ["context", "feature"],
      },
      {
        type: "driving",
        pattern: `${F}/adapters/driving/*`,
        capture: ["context", "feature", "adapter"],
      },
      {
        type: "driven",
        pattern: `${F}/adapters/driven/*`,
        capture: ["context", "feature", "adapter"],
      },
      { type: "entry", pattern: F, capture: ["context", "feature"] }, // feature root: listed after the layers
      {
        type: "context-shared",
        pattern: "src/contexts/*/shared",
        capture: ["context"],
      },
      { type: "context", pattern: "src/contexts/*", capture: ["context"] },
      { type: "shared", pattern: "src/shared" },
      { type: "config", pattern: "src/config" },
    ],
  },
  rules: {
    // The app's limits (QUAL-CPLX-02).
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
            from: { element: { type: "domain" } },
            allow: { to: [own("domain")] },
          },
          {
            from: { element: { type: "application" } },
            allow: {
              to: [own("application"), own("domain"), inContext("entry")],
            },
          },
          {
            from: { element: { type: "driving" } },
            allow: {
              to: [sameAdapter("driving"), own("application"), own("domain")],
            },
          },
          {
            from: { element: { type: "driven" } },
            allow: {
              to: [sameAdapter("driven"), own("application"), own("domain")],
            },
          },
          {
            from: { element: { type: "entry" } },
            allow: {
              to: [
                own("domain"),
                own("application"),
                own("driving"),
                own("driven"),
                inContext("entry"),
              ],
            },
          },
          {
            from: {
              element: {
                type: ["domain", "application", "driving", "driven", "entry"],
              },
            },
            allow: { to: [inContext("context-shared")] },
          },
          {
            from: { element: { type: "context-shared" } },
            allow: { to: [inContext("context-shared")] },
          },
          {
            from: { element: { type: "context" } },
            allow: { to: [inContext("entry"), inContext("context-shared")] },
          },
          ...asking,
          ...hearing,
          {
            from: {
              element: {
                type: [
                  "application",
                  "driving",
                  "driven",
                  "entry",
                  "context",
                  "shared",
                  "config",
                ],
              },
            },
            allow: { to: { element: { type: ["shared", "config"] } } },
          },
          {
            from: { element: { type: ["domain", "context-shared"] } },
            allow: { to: { element: { type: "shared" } } },
          },
          {
            from: { element: { type: "config" } },
            allow: { to: { element: { type: "context" } } },
          },
        ],
      },
    ],
  },
  overrides: [
    {
      // Their names start with a time, and their length is that of the tables.
      files: ["migrations/**", "test/support/example-area/migrations/**"],
      rules: {
        "check-file/filename-naming-convention": "off",
        "max-lines-per-function": "off",
      },
    },
    {
      files: [`${F}/domain/**/*.ts`],
      rules: {
        "no-restricted-imports": [
          "error",
          {
            patterns: [
              "@nestjs/*",
              "class-validator",
              "class-transformer",
              "typeorm",
              "@prisma/*",
              "drizzle-orm",
              "@mikro-orm/*",
              "axios",
            ],
          },
        ],
      },
    },
  ],
});
