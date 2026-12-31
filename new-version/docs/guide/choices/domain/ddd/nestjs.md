# DDD: NestJS

Part of [DDD domain style](index.md). Applies with the app's architecture file and
[choices/stack/nestjs.md](../../stack/nestjs.md).

## NEST-DDD-01 Folders

```
src/
├── main.ts
├── app.module.ts                       # imports one module per context
├── config/
├── shared/                             # technical only
└── contexts/
    ├── billing/
    │   ├── billing.module.ts           # imports the context's feature modules, exports its facade
    │   ├── index.ts                    # public API: module, facade, integration event types
    │   ├── README.md                   # purpose + glossary
    │   ├── shared/
    │   │   ├── money.ts                # value object used by invoices and refunds
    │   │   └── integration-events.ts   # InvoicePaid, InvoiceCancelled
    │   └── features/
    │       ├── invoices/               # folders set by the architecture
    │       └── refunds/
    └── ordering/
        └── …
```

## NEST-DDD-02 The context's public API

- **NEST-DDD-02a** `billing.module.ts` imports the context's feature modules and exports only the
  facade providers. Other contexts import `BillingModule`.
- **NEST-DDD-02b** `index.ts` exports the module, the facade classes and the integration event
  types. Integration events are published with `@nestjs/event-emitter` under their class name and
  received with `@OnEvent` in the listening context's adapter (DES-DDD-06d).

## NEST-DDD-03 Enforcement

The architecture's `eslint-plugin-boundaries` config changes in three ways:

- every feature pattern gets the context prefix, `src/contexts/*/features/*`;
- `context` is captured too, so "own" means same context and same feature;
- two elements are added, the context's `shared/` and the context root.

For `layered`:

```ts
const sameContext = { context: "{{from.element.captured.context}}" };
const sameFeature = { ...sameContext, feature: "{{from.element.captured.feature}}" };
const own = (type: string) => ({ element: { type, captured: sameFeature } });
const inContext = (type: string) => ({ element: { type, captured: sameContext } });
const otherContext = { element: { type: "context", captured: { context: "!{{from.element.captured.context}}" } } };
const F = "src/contexts/*/features/*";

// settings
"boundaries/elements": [
  { type: "api", pattern: `${F}/api`, capture: ["context", "feature"] },
  { type: "application", pattern: `${F}/application`, capture: ["context", "feature"] },
  { type: "domain", pattern: `${F}/domain`, capture: ["context", "feature"] },
  { type: "infrastructure", pattern: `${F}/infrastructure`, capture: ["context", "feature"] },
  { type: "entry", pattern: F, capture: ["context", "feature"] }, // feature root files
  { type: "context-shared", pattern: "src/contexts/*/shared", capture: ["context"] },
  { type: "context", pattern: "src/contexts/*", capture: ["context"] }, // context root files
  { type: "shared", pattern: "src/shared" },
  { type: "config", pattern: "src/config" },
],

// rules
"boundaries/dependencies": ["error", {
  default: "disallow",
  policies: [
    { from: { element: { type: "api" } },
      allow: { to: [own("api"), own("application"), own("domain")] } },
    { from: { element: { type: "application" } },
      allow: { to: [own("application"), own("domain"), inContext("entry")] } },
    { from: { element: { type: "domain" } }, allow: { to: [own("domain")] } },
    { from: { element: { type: "infrastructure" } }, // the anti-corruption layer (DES-DDD-05b)
      allow: { to: [own("infrastructure"), own("application"), own("domain"), otherContext] } },
    { from: { element: { type: "entry" } },
      allow: { to: [own("api"), own("application"), own("domain"), own("infrastructure"), inContext("entry")] } },
    { from: { element: { type: ["api", "application", "domain", "infrastructure", "entry"] } },
      allow: { to: [inContext("context-shared")] } },
    { from: { element: { type: "context-shared" } }, allow: { to: [inContext("context-shared")] } },
    { from: { element: { type: "context" } },
      allow: { to: [inContext("entry"), inContext("context-shared"), otherContext] } },
    { from: { element: { type: ["api", "application", "infrastructure", "entry", "context", "config"] } },
      allow: { to: { element: { type: ["shared", "config"] } } } },
    { from: { element: { type: ["domain", "context-shared"] } },
      allow: { to: { element: { type: "shared" } } } },
    { from: { element: { type: "shared" } },
      allow: { to: { element: { type: ["shared", "config"] } } } },
    { from: { element: { type: "config" } }, allow: { to: { element: { type: "context" } } } },
  ],
}],
```

For `hexagonal` and `clean`, the four layer elements are replaced by that architecture's
elements with the same prefix. The adapters allowed to reach `otherContext` are
`adapters/driven/*` (hexagonal) and `adapters/gateways` (clean).

Tested with oxlint 1.99 and eslint-plugin-boundaries 7.4 on a sample project with two contexts. A
valid layout passes: an adapter calls another context's entry point, and features use their
context's `shared/`. Each of these is reported:

- an adapter importing another context's domain;
- `application/` importing another context's entry point;
- `application/` importing another context's `shared/`;
- a context's `shared/` importing a feature.
