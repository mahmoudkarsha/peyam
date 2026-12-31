# Seed and Test Data

Part of [Data and Persistence](index.md).

## DATA-SEED-01 Reference data is a migration

Data the app can't run without, the same in every environment (countries, currencies, plans,
roles), is inserted and changed by migrations (TECH-DATA-03), so it reaches every environment the
same way the schema does. Each row has a fixed ID, written in the migration, so code and other
migrations can refer to it.

## DATA-SEED-02 Local data comes from a seed script

- **DATA-SEED-02a** [`scripts/seed.sh`](../../../../scripts/seed.sh) fills a local database with fake but realistic data: a few
  users with known logins (`admin@example.test`, documented in getting-started, DOC-START), and
  enough records to use every screen.
- **DATA-SEED-02b** It goes through the app's own code (use cases or the API), not raw inserts,
  so seeded data obeys the same rules as real data.
- **DATA-SEED-02c** It can run again on an existing database: it first deletes what it seeded
  before, or skips what exists.
- **DATA-SEED-02d** It refuses to run unless every database address is on this computer (`localhost`), so it can never reach a server.
- **DATA-SEED-02e** The script only finds and starts the seed command of each backend, with that backend's own settings (DEP-LOCAL-06). The command is part of the backend's code:

  | Stack | Command |
  |---|---|
  | NestJS | A script `seed` in its `package.json` |
  | FastAPI | `scripts/seed.py` |
  | Spring Boot | The profile `seed` (`application-seed.yml`) |

## DATA-SEED-03 Test data is built by each test

- **DATA-SEED-03a** Each test creates the data it needs with builders or factories (TEST-BODY-04),
  and starts from a known state (TEST-LVL-03c).
- **DATA-SEED-03b** No shared fixture files, database dumps or "the test database", and tests
  never rely on the seed script's data. Reference data from migrations (DATA-SEED-01) is the only
  data a test may expect to exist.
- **DATA-SEED-03c** [E2E tests](../testing/e2e.md) create their own users and data through the API at the start of the
  run, with unique names, so runs don't collide.

## DATA-SEED-04 Fake data

| Stack | Library |
|---|---|
| TypeScript | `@faker-js/faker` |
| Python | Faker |
| Java | Datafaker |
| Dart | `faker` |

- **DATA-SEED-04a** The fake data library is seeded with a fixed number in tests, so a failing run
  can be repeated exactly (TEST-LVL-05).
- **DATA-SEED-04b** Fake emails use the reserved `.test` or `example.com` domains, and fake phone
  numbers use ranges reserved for fiction, so nothing is ever sent to a real person.

## DATA-SEED-05 Production data stays in production

- **DATA-SEED-05a** Production data is never copied to a laptop, a test environment or a test
  fixture.
- **DATA-SEED-05b** When a bug can only be reproduced with production data, an anonymized extract
  is made on the server: personal fields are replaced with fake values before the data leaves it,
  and the extract is deleted once the bug is fixed.
