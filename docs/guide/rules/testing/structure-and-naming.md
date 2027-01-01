# Structure and Naming

Part of [Testing](index.md).

## TEST-STR-01 Unit tests follow the language's standard

| Stack | Where | Example |
|---|---|---|
| TypeScript (React, NestJS) | Next to the file it tests | `src/features/orders/domain/order.ts` → `order.test.ts` |
| Python | `tests/unit/`, mirroring `src/<package>/` | `src/myapp/features/orders/domain/order.py` → `tests/unit/features/orders/domain/test_order.py` |
| Java | `src/test/java/`, mirroring the main package | `com/org/app/orders/domain/Order.java` → `OrderTest.java` in the same package |
| Dart (Flutter) | `test/`, mirroring `lib/` | `lib/features/orders/domain/order.dart` → `test/features/orders/domain/order_test.dart` |

The path of a unit test MUST show which source file it tests (STR-10). One unit test file per
source file.

## TEST-STR-02 Integration and contract tests have their own folder

| Stack | Integration | Contract |
|---|---|---|
| TypeScript | `test/integration/<feature>/` in the app | `test/integration/contract/` |
| Python | `tests/integration/<feature>/` | `tests/integration/contract/` |
| Java | `src/test/java/`, in the feature's package | `src/test/java/<base package>/contract/` |
| Dart (Flutter) | `test/integration/<feature>/` | No contract tests (the backend has them) |

One integration test file per use case or endpoint (`cancel-order.int.test.ts`), or per screen
for frontends (`orders-page.int.test.tsx`). Keeping the levels apart lets each one run on its own
(TEST-RUN-01).

## TEST-STR-03 E2E tests

| Kind | Where |
|---|---|
| Web journeys (Playwright) | `e2e/` at the repo root, its own package. One file per journey: `e2e/checkout.test.ts` |
| Flutter journeys | `integration_test/` in the app, Flutter's standard folder: `integration_test/checkout_test.dart` |

## TEST-STR-04 Shared test code

Fakes, test data builders and setup helpers live in one place per app, never copied between test
files:

| Stack | Folder |
|---|---|
| TypeScript | `test/support/` (fakes, builders, MSW handlers, render helpers) |
| Python | `tests/support/` plus `conftest.py` files for fixtures |
| Java | `src/test/java/<base package>/support/` |
| Dart | `testing/` next to `lib/` (fakes and models, as in Flutter's architecture guide) |

## TEST-NAME-01 File names

| Stack | Unit | Integration and contract |
|---|---|---|
| TypeScript | `<file>.test.ts(x)` | `<use-case>.int.test.ts(x)` |
| Python | `test_<module>.py` | `test_<use_case>.py` |
| Java | `<Class>Test.java` | `<UseCase>IT.java` (Maven and Gradle's convention for integration tests) |
| Dart | `<file>_test.dart` | `<use_case>_test.dart` |

TypeScript uses one suffix, `.test.ts`, in every app, including NestJS (instead of its `.spec.ts`)
and Playwright.

## TEST-NAME-02 Test names describe behaviour

A test's name says **what happens** and **when**, in the language of the business, so a failing
test reads as a broken rule:

| Stack | Form | Example |
|---|---|---|
| TypeScript | `describe("<unit>")` + `it("<does what> when <condition>")` | `describe("Order.cancel")` → `it("rejects cancelling when the order has shipped")` |
| Dart | `group("<unit>")` + `test("<does what> when <condition>")` | `group('Order.cancel')` → `test('rejects cancelling when the order has shipped')` |
| Python | `test_<unit>_<does what>_when_<condition>` | `test_cancel_rejects_when_order_has_shipped` |
| Java | `<method>_<condition>_<result>` (Google Java style) | `cancel_whenShipped_throwsOrderAlreadyShipped` |

Names like `test1`, `works`, `testCancel` or `should work correctly` are not allowed.
