# Data and Persistence

How databases are named, shaped and changed. PostgreSQL is the database for every backend
(TECH-FW-02), and [others](../../choices/database/index.md) are allowed with an ADR; the data access library per stack is in [TECH-DATA](../tech-stack/data-access.md)
and how migrations are deployed is in [DEP-MIG](../migrations/index.md).

## Contents

| # | File | Covers | Rules |
|---|---|---|---|
| 1 | [Naming](naming.md) | Tables, columns, keys, timestamps, indexes, constraints, enums | DATA-NAME-* |
| 2 | [Schema design](schema-design.md) | Normalization, constraints, deleting, history, files | DATA-SCH-* |
| 3 | [Seed and test data](seed-and-test-data.md) | Reference data, local seed, test data, fake data, production data | DATA-SEED-* |

## Enforcement

Naming is checked in review (QUAL-REV) for now. Each ORM is configured to produce these names, so
generated migrations follow them without hand edits (DATA-NAME-07).
