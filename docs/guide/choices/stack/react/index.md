# Stack: React + Vite (TypeScript)

Single-page apps built with Vite. Next.js is not a supported stack: projects that need it write an
ADR (see the [guide README](../../../README.md#breaking-a-rule)).

Applies on top of the general rules in [rules/structure](../../../rules/structure/index.md).

**Everything about React**

| Page | What it answers |
|---|---|
| This page | Where files go, doc comments, libraries, tests |
| [Pages](pages.md) | Layouts, routes, titles, the states of a page, phones |
| [Forms](forms.md) | Checking input, showing errors, saving once |
| [Lists and tables](lists.md) | Filters, sorting, next and previous |
| [Logging in](login.md) | Who the user is, pages that need a login, logging out |
| [Texts and translations](translations.md) | Where the texts are, more than one language |
| [Accessibility](accessibility.md) | Keyboard, screen readers, zoom, and what checks them |
| `templates/` | The shared code that these pages use, ready to copy |

What belongs to another choice or topic stays there:

| Page | What it answers |
|---|---|
| [Styling](../../styling/index.md) | Colours, `theme.css`, `DESIGN.md`, components |
| [Feature-layered in React](../../architecture/feature-layered/react.md) | The layers inside a feature, and who may import whom |
| [Generated clients](../../../rules/api/generated-clients.md) | Calling the API |
| [Frontend errors](../../observability/telemetry/frontend-errors.md) | Reporting crashes |

All pages but this one are for web apps. A package of React components needs only this page.

## 1. Folder structure

```
web/
├── public/                         # copied as-is: favicon, robots.txt
├── src/
│   ├── main.tsx                    # entry point: renders <App />, nothing else
│   ├── app/                        # wiring
│   │   ├── app.tsx                 #   root component
│   │   ├── router.tsx              #   all routes, with the layout of each (REACT-PAGE-02)
│   │   ├── layouts/                #   app-layout, auth-layout, use-page-focus: what stays while pages change
│   │   ├── providers.tsx           #   QueryClient, theme, error boundary
│   │   └── i18n.ts                 #   the setup of the translations (REACT-I18N-02)
│   ├── features/
│   │   └── orders/                 # inside: set by the architecture (below)
│   ├── shared/
│   │   ├── ui/                     # everything about the look: theme.css, primitives/, components/ (UI-01)
│   │   ├── http/                   # the way to the API's client, wherever that is (REACT-STR-07)
│   │   ├── config/                 # app-config.ts: reads window.__CONFIG__ (REACT-STR-10)
│   │   ├── forms/, lists/          # what all forms and lists share
│   │   ├── format/                 # dates, money, numbers
│   │   └── hooks/                  # hooks used by 2+ features
│   ├── assets/                     # images and fonts imported from code
│   ├── locales/                    # translation files
├── test/                           # rules/testing
│   ├── setup.ts
│   ├── support/                    # fakes, builders, MSW handlers, render helpers
│   └── integration/
│       └── orders/orders-page.int.test.tsx
├── DESIGN.md                       # when to use which colour and component (UI-05)
├── index.html
├── vite.config.ts
├── tsconfig.json
├── oxlint.config.ts
└── package.json
```

Inside each feature, the folders come from the app's architecture ([DES-ARCH-01](../../architecture/index.md)):
[feature-layered](../../architecture/feature-layered/react.md).

### Rules

- **REACT-STR-01** `main.tsx` only mounts the app. Routes live in `app/router.tsx`, providers in
  `app/providers.tsx`.
- **REACT-STR-02** Each feature's `index.ts` exports only what other code needs: usually the functions that
  load its pages, for the router ([REACT-PAGE-03](pages.md)), and, if needed, a few hooks, components or types.
  Everything else stays internal.
- **REACT-STR-03** Components never call `fetch` or the SDK directly. They use hooks from the
  feature's `data/` layer.
- **REACT-STR-04** `domain/` files are plain TypeScript: no React, no JSX, no SDK imports. That
  keeps them unit-testable without rendering anything.
- **REACT-STR-05** Pages are named `<name>-page.tsx`. Of a feature's components, the router uses only these.
- **REACT-STR-06** Routing structure doesn't drive folder structure: one feature MAY own several
  routes; routes are declared in one place (`app/router.tsx`). Layouts, routes and the states of a page: [React pages](pages.md).
- **REACT-STR-07** Generated SDK code lives in `packages/sdk-*` (monorepo) or `src/shared/http/generated/` (single-app repo) and is never edited. The app's
  code imports the client from `@/shared/http` and its Zod schemas from `@/shared/http/schemas` in both cases
  ([API-GEN-03](../../../rules/api/generated-clients.md)), so only these two files know where it is.
- **REACT-STR-10** Settings of the environment, such as the API's address, are read in one place,
  [`src/shared/config/app-config.ts`](templates/config/app-config.ts), and everything imports `appConfig` from there. It isn't in `app/`, because features and
  `shared/` may not import that. A setting that is missing stops the app at once, with its name.

### Naming

| Thing | Convention | Example |
|---|---|---|
| Folders | kebab-case | `features/order-history/` |
| Files | kebab-case | `order-list.tsx`, `orders-queries.ts` |
| Component (export) | PascalCase, one per file, name matches file | `order-list.tsx` → `OrderList` |
| Hooks | `use-` prefix, file and export match | `use-order-filters.ts` → `useOrderFilters` |
| Tests | Unit: next to the file, `.test.ts(x)`; integration: `test/integration/<feature>/`, `.int.test.tsx` ([rules/testing](../../../rules/testing/structure-and-naming.md)) | `order-list.test.tsx` |
| Constants | `UPPER_SNAKE_CASE` | `MAX_PAGE_SIZE` |

### Path aliases

- **REACT-STR-08** One alias, `@/` → `src/`. Import across folders with `@/features/orders`, not
  `../../../features/orders`. Relative imports are only for files in the same feature, and inside
  `shared/ui/`: then its files also work in `packages/ui`.

### Enforcement

- **REACT-STR-09** Layer and feature boundaries (STR-07, STR-08) are enforced with
  `eslint-plugin-boundaries` in oxlint, run in CI as part of `lint` (config in
  [REACT-FLAY-03](../../architecture/feature-layered/react.md)). File naming is enforced with
  `eslint-plugin-check-file`, and circles between features are found by dependency-cruiser ([STR-DEP-04](../../../rules/structure/dependencies.md)).

## 2. Code documentation

TSDoc syntax, following the rules in [rules/documentation/code-documentation.md](../../../rules/documentation/code-documentation.md).

- **REACT-DOC-01** Component props are documented on the fields of the props type, not with
  `@param props.x`. Editors show field docs on hover.
- **REACT-DOC-02** Hooks document what they return with `@returns`.

```tsx
/** Props of {@link OrderList}. */
export interface OrderListProps {
  /** Orders to show, newest first. */
  orders: Order[];
  /** Called when the user opens an order. */
  onSelect: (orderId: string) => void;
}

/**
 * Lists orders with their status and total.
 *
 * Shows an empty state when `orders` is empty.
 */
export function OrderList({ orders, onSelect }: OrderListProps) {}

/**
 * Loads the current user's orders.
 *
 * @param filters - Status and date range; an empty object loads all orders.
 * @returns The orders query, refetched every 30 seconds while the tab is visible.
 */
export function useOrders(filters: OrderFilters) {}
```

**Enforcement (REACT-DOC-03):** `eslint-plugin-jsdoc` with `require-jsdoc` set to `publicOnly`
for exported functions, classes, interfaces, type aliases and constants; `eslint-plugin-tsdoc`
checks syntax. Both are in [`oxlint.base.ts`](../../../../../oxlint.base.ts). `jsdoc/require-param` and `jsdoc/require-returns` stay off: DOC-CODE-04 leaves them to
judgement.

## 3. Libraries

TanStack Query, React Router, React Hook Form + Zod ([forms](forms.md)), Tailwind and shadcn ([styling](../../styling/index.md)): see [rules/tech-stack](../../../rules/tech-stack/libraries.md).

## 4. Testing

Structure, names and commands: [rules/testing](../../../rules/testing/index.md). Tools: Vitest, Testing Library, axe, MSW: [TEST-TOOL-03](../../../rules/testing/tools.md).

## 5. Patterns

Layers and patterns come from the app's architecture: [feature-layered for React](../../architecture/feature-layered/react.md).
