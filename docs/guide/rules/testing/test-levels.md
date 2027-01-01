# Test Levels

Part of [Testing](index.md).

## TEST-LVL-01 Four levels

Every app has tests at these levels, sized like Google's small, medium and large tests:

| Level | Tests | Real parts | Fake parts | Speed | How many |
|---|---|---|---|---|---|
| **Unit** | Domain rules, value objects, mappers, use cases with fake ports, view models and controllers, pure functions | Only the code under test | Ports (repositories, gateways, clients) | Milliseconds | Most tests |
| **Integration** | One feature through its real adapters: HTTP → service → database, repositories, the error handler, migrations. Frontends: a feature's screens with the real data layer | Database, broker and cache in containers (Testcontainers) | External systems you don't own (a fake HTTP server) | Seconds | Every endpoint, repository and screen |
| **Contract** | The app matches `contracts/openapi.yaml` and `contracts/errors.yaml` | The running app | External systems | Seconds | One suite per backend |
| **E2E** | A few critical user journeys (sign in, checkout) through the whole stack | Everything | Nothing | Minutes | Critical paths only |

A `library` without I/O has only unit tests. A `docs-site` has none (its build is its check).

## TEST-LVL-02 Business rules are tested at the unit level

Every business rule listed in a feature README (DOC-FEAT-01, "Business rules") MUST have at least
one unit test, and the test's name states the rule. Integration tests prove the pieces are
connected; they don't replace the rule's unit test.

## TEST-LVL-03 Integration tests use the real database

- **TEST-LVL-03a** Integration tests run against the same database engine and version as
  production, started by Testcontainers. In-memory stand-ins (H2, SQLite for a Postgres app,
  mocked repositories) MUST NOT be used: they pass where production fails.
- **TEST-LVL-03b** The schema comes from the real migrations, run at the start of the suite, so
  every run also tests the migrations.
- **TEST-LVL-03c** Each test starts from a known state: it runs in a transaction that is rolled
  back, or the tables it uses are emptied first. Tests never depend on each other's data or order.
- **TEST-LVL-03d** With several organizations in one system, a test makes an organization of its own when it counts something or reaches a limit. In a shared one, it also counts what the test next to it
  makes, and fails only sometimes.

## TEST-LVL-04 Fakes over mocks

- **TEST-LVL-04a** A port is replaced by a hand-written fake that works
  (`InMemoryOrderRepository`, `FixedClock`), kept in a shared test folder so every test uses the
  same one.
- **TEST-LVL-04b** A mocking library is used only to check that a call happened when that call
  *is* the behaviour (an email was sent, an event was published), never to script return values
  for every collaborator.
- **TEST-LVL-04c** Never mock what you don't own. A third-party API is wrapped in an adapter
  (DES-HEX-04, DES-CLEAN-05); unit tests fake the adapter, and the adapter's own integration test
  runs against a fake HTTP server.

## TEST-LVL-05 Tests are deterministic

- **TEST-LVL-05a** No real clock, random values or network calls to the outside world. Time and
  IDs come from the injected `Clock` and `IdGenerator` (DES-PRIN-13).
- **TEST-LVL-05b** No `sleep` to wait for something. Wait for the condition with the test tool's
  polling (Awaitility, `waitFor`, `expect.poll`), with a timeout.
- **TEST-LVL-05c** A flaky test is fixed or deleted on the branch that found it. It is never
  retried until green or skipped without an issue (`TODO(#123)`, QUAL-TODO-01).
