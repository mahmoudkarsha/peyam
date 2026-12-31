# Feature-Layered Architecture: React

Part of [feature-layered architecture](index.md). Applies with the stack-wide rules in
[choices/stack/react/](../../stack/react/index.md).

## REACT-FLAY-01 Feature folder

```
src/features/orders/
├── index.ts                        # public entry point: functions that load its pages (REACT-PAGE-03), a few hooks or types
├── README.md
├── data/
│   ├── orders-queries.ts           # server-state hooks around the generated ones: useOrders, useCreateOrder
│   └── order-mapper.ts             # SDK DTO -> domain type
├── domain/
│   ├── order.ts                    # types the UI works with
│   ├── order-total.ts              # pure logic
│   └── order-total.test.ts
└── presentation/
    ├── orders-page.tsx
    ├── orders-page.test.tsx
    ├── order-list.tsx
    └── use-order-filters.ts        # screen state
```

## REACT-FLAY-02 Server state and screen state

- **REACT-FLAY-02a** Server state lives in `data/` as query and mutation hooks
  (`useOrders`, `useCreateOrder`). They are thin wrappers around the hooks that orval generates
  ([API-GEN-02](../../../rules/api/generated-clients.md)): the generated one makes the call and has the types and the query key, and
  ours adds what the feature decides: mapping to domain types (`select`), how long data is fresh, and what to reload.
  Query keys are the generated ones (`getListOrdersQueryKey()`), never written by hand.
- **REACT-FLAY-02d** `presentation/` imports only our hooks, never the SDK: not from `@/shared/http`, and not from the package `@shop/sdk-…`. A new version of
  the API then changes one folder.
- **REACT-FLAY-02b** Screen state lives in `presentation/`, in the component or a `use-*` hook
  next to it. A global store is used only for state several features share (session, theme), and
  it lives in `shared/` or `app/`.
- **REACT-FLAY-02c** Mutations invalidate the queries they affect in their `onSuccess`, in
  `data/`, not in the component.

## REACT-FLAY-03 Enforcement

`eslint-plugin-boundaries` (v7) checks DES-FLAY-02 and STR-08. `no-restricted-imports` keeps
`domain/` free of React and HTTP code, and keeps the HTTP client out of `presentation/`
(DES-FLAY-04b). Everything runs in [oxlint](../../../rules/code-quality/linting.md), in `lint`. The plugin needs the dev
dependency `eslint-import-resolver-typescript` to follow imports of TypeScript files.

```ts
// apps/web/oxlint.config.ts
import { defineConfig } from "oxlint";
import { base, react } from "../../oxlint.base.ts"; // QUAL-LINT-01

const sameFeature = { feature: "{{from.element.captured.feature}}" };
const own = (type: string) => ({ element: { type, captured: sameFeature } });
// The ways to the API. The last two are the generated package of a monorepo, whatever the project's name is.
const HTTP_CLIENTS = ["axios", "better-auth/*", "@/shared/http", "@/shared/http/*", "@*/sdk-*", "@*/sdk-*/*"];

export default defineConfig({
  extends: [base, react], // with designRules(…) from choices/styling
  options: { typeAware: true },
  ignorePatterns: ["**/generated/**"],
  jsPlugins: ["eslint-plugin-boundaries"],
  settings: {
    // Without this, no import of a TypeScript file is found, and nothing is ever reported.
    "import/resolver": { typescript: { alwaysTryTypes: true } },
    "boundaries/elements": [
      { type: "presentation", pattern: "src/features/*/presentation", capture: ["feature"] },
      { type: "data", pattern: "src/features/*/data", capture: ["feature"] },
      { type: "domain", pattern: "src/features/*/domain", capture: ["feature"] },
      { type: "entry", pattern: "src/features/*", capture: ["feature"] }, // index.ts: listed after the layers
      { type: "shared", pattern: "src/shared" },
      { type: "app", pattern: "src/app" },
    ],
  },
  rules: {
    // The app's limits (QUAL-CPLX-02).
    "sonarjs/cognitive-complexity": ["error", 15],
    "max-lines-per-function": ["error", { max: 50, skipBlankLines: true, skipComments: true }],
    "max-params": ["error", { max: 4 }],
    "boundaries/dependencies": ["error", {
      default: "disallow",
      policies: [
        { from: { element: { type: "presentation" } },
          allow: { to: [own("presentation"), own("data"), own("domain"), { element: { type: "entry" } }] } },
        { from: { element: { type: "data" } },
          allow: { to: [own("data"), own("domain"), { element: { type: "entry" } }] } },
        { from: { element: { type: "domain" } }, allow: { to: [own("domain")] } },
        { from: { element: { type: "entry" } },
          allow: { to: [own("presentation"), own("data"), own("domain"), { element: { type: "entry" } }] } },
        { from: { element: { type: ["presentation", "data", "domain", "entry", "shared", "app"] } },
          allow: { to: { element: { type: "shared" } } } },
        { from: { element: { type: "app" } }, allow: { to: { element: { type: ["entry", "app"] } } } },
      ],
    }],
  },
  overrides: [
    {
      files: ["src/features/*/domain/**/*.{ts,tsx}"],
      rules: {
        "no-restricted-imports": ["error", {
          patterns: ["react", "react-dom", "@tanstack/*", ...HTTP_CLIENTS],
        }],
      },
    },
    {
      files: ["src/features/*/presentation/**/*.{ts,tsx}"],
      rules: {
        "no-restricted-imports": ["error", { patterns: HTTP_CLIENTS }],
      },
    },
  ],
});
```

Tested with oxlint 1.99 and eslint-plugin-boundaries 7.4 on a sample project. A valid feature passes,
including a page that uses another feature's entry point. Each of these is reported:

- `domain/` importing `data/`;
- `domain/` importing React;
- `data/` importing `presentation/`;
- a component importing the HTTP client, from `@/shared/http`, from the package `@shop/sdk-api` or from `better-auth/react`;
- another feature importing a feature's `data/` directly;
- `shared/` importing a feature.
