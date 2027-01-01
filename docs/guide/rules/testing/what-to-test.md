# What to Test

Part of [Testing](index.md).

## TEST-WHAT-01 Test behaviour, not implementation

- **TEST-WHAT-01a** A test calls the unit's public API and checks what comes out: a return value,
  a thrown error, a saved state, a published event, what the user sees. It never reaches into
  private methods or fields. A refactor that keeps the behaviour MUST NOT break a test.
- **TEST-WHAT-01b** Check state over interactions: assert on the result or on the fake's contents
  (`repository.findById(id)` shows `CANCELLED`), not on which methods were called in which order.
  Interactions are checked only when the call *is* the behaviour (TEST-LVL-04b).
- **TEST-WHAT-01c** Frontend tests act like the user: find elements by role, label and text, click
  and type, and check what is on the screen. They never check component state, props or hook
  internals.
- **TEST-WHAT-01d** No snapshot tests. They pass whatever the output is the first time and fail on
  every harmless change, so they get updated without being read.

## TEST-WHAT-02 Every bug gets a regression test first

A bug fix starts with a test that fails because of the bug, at the lowest level that can show it.
The fix makes it pass. The test stays, named after the behaviour, not the issue number.

## TEST-WHAT-03 What each test covers

For the behaviour under test, cover:

1. the main success case;
2. each business rule that can refuse it (each error code it can return);
3. boundaries: zero, one, the maximum, just over the maximum, empty lists, missing optional values;
4. for endpoints: invalid input (400), not signed in (401), not allowed (403), not found (404).

## TEST-WHAT-04 What not to test

- the framework or a library (that Spring maps JSON, that React renders);
- generated code (SDKs, ORM clients, `*.g.dart`);
- code with no logic: plain data classes and DTOs, getters, simple delegations, wiring. They are
  covered by the tests of the code that uses them;
- private methods on their own: they are tested through the public method that calls them.

## TEST-WHAT-05 Each architecture's layers

Each piece is tested at the lowest level that proves it works.

**`layered`**

| Layer | Level | What |
|---|---|---|
| `domain/` | Unit | Every rule and state change, including the refused ones |
| `application/` | Unit, with fakes | Orchestration: what is saved, which events are published, which errors come out |
| `infrastructure/` | Integration | Repository queries against the real database; clients against a fake HTTP server |
| `api/` | Integration | Status codes, validation, error codes from `errors.yaml`, authentication and authorization (TEST-WHAT-03 item 4) |

**`hexagonal`**

| Part | Level | What |
|---|---|---|
| `domain/` | Unit | As in layered |
| `application/` services | Unit, with fakes of the driven ports | As layered's `application/` |
| `adapters/driven/` | Integration | Each adapter against the real database or a fake HTTP server, including its error translation (DES-HEX-04) |
| `adapters/driving/` | Integration | As layered's `api/`; event listeners with a published event |

**`clean`**

| Part | Level | What |
|---|---|---|
| `domain/` | Unit | As in layered |
| Each use case | Unit, with fake gateways | One test file per use case: input → output model, and each error |
| `adapters/presenters/` | Unit | Output model → response; presenters are pure |
| `adapters/controllers/` | Integration | As layered's `api/` |
| `adapters/gateways/` | Integration | As hexagonal's driven adapters |

**`vertical-slice`**

| Part | Level | What |
|---|---|---|
| Each slice | Integration | The endpoint end to end against the real database: TEST-WHAT-03 in full |
| `rules/` | Unit | Every function |
| `data/` shared queries | Integration | Against the real database |
| `clients/` | Integration | Against a fake HTTP server |

**`ddd`** (on top of the architecture's table)

| Part | Level | What |
|---|---|---|
| Aggregates | Unit | Every invariant holds after every method; children change only through the root |
| Anti-corruption adapters | Integration | The other context's answers and errors are translated into this context's language |
| Integration events | Unit | The mapping from domain event to integration event, and from integration event to this context's action |

**`feature-layered`** (React, Flutter)

| Layer | Level | What |
|---|---|---|
| `domain/` | Unit | Pure rules: totals, validation, formatting |
| `data/` | Unit for mappers with logic; integration for repositories and query hooks against MSW or `DioAdapter` | DTO → domain mapping, error codes reaching the UI as typed errors |
| `presentation/` | Integration | Each page or screen with the real data layer: loading, data, empty and error states, and each user action |
| Screen-state hooks and controllers with logic | Unit | Their state changes |

**`flutter-mvvm`** (as in Flutter's architecture guide)

| Part | Level | What |
|---|---|---|
| View models | Unit, with fake repositories | Every state and every user action: this is where most tests are |
| Repositories | Unit, with fake services | Caching, mapping API models to domain models, error handling |
| Services | Integration | Against `DioAdapter` |
| Widgets (views) | Widget test, with a view model on fake repositories | What is shown for each state, and that actions reach the view model |

## TEST-WHAT-06 Review

Review (QUAL-REV-03) checks that the tests on the branch follow this table and that every business
rule in the feature README has a test named after it (TEST-LVL-02). The tools can't check either.
