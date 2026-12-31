# Testing

Which tests every app has, where they live, how they are named, how long they may be, and how
they run.

## Contents

| # | Topic | Covers | Rules |
|---|---|---|---|
| 1 | [Test levels](test-levels.md) | Unit, integration, contract, E2E; real database; fakes over mocks; no flaky tests | TEST-LVL-* |
| 2 | [Structure and naming](structure-and-naming.md) | Where each level lives in every stack, shared test code, file and test names | TEST-STR-*, TEST-NAME-* |
| 3 | [Writing a test](writing-a-test.md) | Arrange-act-assert, one behaviour, no logic, builders; ≤ 30 lines per test, ≤ 400 per file | TEST-BODY-*, TEST-SIZE-* |
| 4 | [Running tests](running-tests.md) | One command per level, what runs locally and in CI, the checks on test files | TEST-RUN-* |
| 5 | [Coverage](coverage.md) | Gates (80% lines, 70% branches, 90% domain), what is excluded, one report per app | TEST-COV-* |
| 6 | [Tools](tools.md) | Runner, real dependencies, fake HTTP server and E2E tool for each stack, with setup | TEST-TOOL-* |
| 7 | [What to test](what-to-test.md) | Behaviour not implementation, regression tests, what to cover and skip, each architecture's layers | TEST-WHAT-* |
| 8 | [E2E tests](e2e.md) | What is in `e2e/`, addresses, users with a confirmed address, administrators | TEST-E2E-* |

All numbers here (coverage gates, test sizes) are defaults; each app sets its own in
`project.yml` ([CLS-LIM](../../project-file.md#limits)).

Rule IDs in this topic have the form `TEST-<AREA>-<NN>`.

## At a glance

| Stack | Unit test | Integration test | Test name |
|---|---|---|---|
| TypeScript | `src/…/order.test.ts` | `test/integration/orders/cancel-order.int.test.ts` | `it("rejects cancelling when the order has shipped")` |
| Python | `tests/unit/…/test_order.py` | `tests/integration/orders/test_cancel_order.py` | `test_cancel_rejects_when_order_has_shipped` |
| Java | `src/test/java/…/OrderTest.java` | `src/test/java/…/CancelOrderIT.java` | `cancel_whenShipped_throwsOrderAlreadyShipped` |
| Dart | `test/…/order_test.dart` | `test/integration/orders/cancel_order_test.dart` | `test('rejects cancelling when the order has shipped')` |

## Templates

| File | Copied to | Rules |
|---|---|---|
| [scripts/e2e.sh](../../../../scripts/e2e.sh) | `scripts/e2e.sh`, when an app runs on a server | TEST-RUN-02 |
| [e2e/](../../../../e2e/playwright.config.ts) | `e2e/`, when a web app runs on a server | TEST-E2E-01 |

## Enforcement

- [`guide check`](../../project-file.md#enforcement) checks file length, file names and placement, and Dart
  tags (TEST-RUN-03). It was tested on a sample monorepo with all four stacks: a valid layout passes,
  and each of 7 kinds of problem is reported.
- The Dart tag split (TEST-RUN-01) was tested with Dart 3.13: unit runs skip tagged files, and
  integration runs include only them.
- Its coverage check was tested on real reports from coverage.py (lcov) and JaCoCo (XML)
  and a Dart-style lcov file: its numbers match the reports, the defaults and `project.yml`
  values are applied, and generated Dart files are left out.
- The Gradle `integrationTest` and `jacocoTestReport` setup (TEST-RUN-01, TEST-COV-03) is Gradle's
  standard setup but has not been run here.
- Test names, arrange-act-assert, test case length, the use of fakes and what is tested per layer
  (TEST-WHAT-*) are checked in review (QUAL-REV-03).
