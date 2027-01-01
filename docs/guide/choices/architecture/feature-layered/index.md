# Feature-Layered Architecture (Frontends)

Part of [Design and Architecture](../index.md). Declared as
`architecture: feature-layered` ([DES-ARCH-01](../index.md)).

**For:** `web`, `mobile`. The default frontend architecture.

**Stack files:** [React](react.md) · Flutter

Each feature (STR-05) is split into three layers. The UI sits on top, the data access in the
middle, and plain types and rules at the bottom.

## DES-FLAY-01 Three layers

| Layer | Contains | MUST NOT contain |
|---|---|---|
| `presentation/` | Pages or screens, components or widgets, screen state (view hooks, controllers) | Direct HTTP calls, API DTOs |
| `data/` | API calls, API DTOs and their mappers, repository implementations, server-state hooks or providers | UI code |
| `domain/` | The types the UI works with, repository interfaces, pure rules (totals, validation, formatting) | UI code, HTTP code, state-management libraries |

STR-06a … c apply.

## DES-FLAY-02 Dependencies point down

```mermaid
flowchart LR
  presentation --> data --> domain
  presentation --> domain
```

| Layer | MAY import |
|---|---|
| `presentation/` | `data/`, `domain/` |
| `data/` | `domain/` |
| `domain/` | Nothing outside `domain/` (and framework-free `shared/` code) |

The feature's entry point (`index.ts`, the Dart barrel file) MAY import every layer, and other
features import only that entry point (STR-08).

## DES-FLAY-03 Where each piece goes

| Piece | Layer | Rule |
|---|---|---|
| Domain type (`Order`), value types, pure rules | `domain/` | Plain language code, unit-tested without rendering |
| Repository interface | `domain/` | Only when there is more than one implementation or a test needs a fake (DES-PRIN-05b) |
| API client calls, DTOs, DTO → domain mappers | `data/` | DTOs never reach `presentation/` |
| Server state: queries, mutations, caching | `data/` | React: TanStack Query hooks; Flutter: Riverpod providers |
| Screen state: filters, form state, selection | `presentation/` | Next to the screen that owns it |
| Pages or screens, components or widgets | `presentation/` | Only pages or screens are routed |

## DES-FLAY-04 Frontend rules

- **DES-FLAY-04a** The domain stays thin. Business rules that must hold live in the backend.
  The frontend's `domain/` holds only what the UI needs to compute or check before calling the
  API.
- **DES-FLAY-04b** Components and widgets never call the API. They use `data/` hooks or
  providers (REACT-STR-03, FLUTTER-STR-05).
- **DES-FLAY-04c** Server state lives in the server-state layer (`data/`), never copied into
  screen state. Screen state holds only what the user is doing on the screen.
- **DES-FLAY-04d** Errors from the API arrive as one error type with the catalog `code`
  ([DES-ERR-08](../../../rules/design/error-handling.md)) and are shown as translated messages.

## DES-FLAY-05 Enforcement

| Stack | Tool |
|---|---|
| React | `eslint-plugin-boundaries` ([REACT-FLAY-03](react.md)) |
| Flutter | An architecture test that reads `lib/` imports (FLUTTER-FLAY-03) |
