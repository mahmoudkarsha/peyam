# Schema Design

Part of [Data and Persistence](index.md). Changing a schema safely (expand → contract) is in
[DEP-MIG-03](../migrations/index.md).

## DATA-SCH-01 Normalized by default

- **DATA-SCH-01a** Tables are in third normal form: each fact is stored once.
- **DATA-SCH-01b** Denormalizing (a copied column, a counter, a summary table) is allowed only
  for a read problem that was measured, with a SQL comment on the column or table saying what it
  copies and what keeps it in sync.
- **DATA-SCH-01c** A `jsonb` column is for data the app stores and returns as a whole (settings,
  a payload from another system). Anything the app filters, joins or validates on is a real
  column.

## DATA-SCH-02 The database enforces what it can

The domain checks every rule first (DES-DOM); the database is the second line, so a bug or a
script can't store broken data:

- **DATA-SCH-02a** Columns are `NOT NULL` unless "no value" means something.
- **DATA-SCH-02b** Every reference is a foreign key, and every foreign key column has an index
  (Postgres doesn't create one). With `domain: ddd` this holds inside a context. Into the schema of another context there
  is no foreign key: a context keeps only the ID ([DES-DDD-07d](../../choices/domain/ddd/index.md)), and removes its own rows when the other one's event says that the thing is
  gone (DES-DDD-06). A foreign key would tie both together, and one could no longer change or move its tables alone.
- **DATA-SCH-02c** Simple invariants are constraints too: `UNIQUE` (`orders_number_key`),
  `CHECK` for ranges and enums (`quantity > 0`, DATA-NAME-06).
- **DATA-SCH-02d** `ON DELETE CASCADE` only for rows that belong to their parent (an order's
  items). Everything else uses the default (`NO ACTION`), so deleting a referenced row fails.

## DATA-SCH-03 Deleting

- **DATA-SCH-03a** Hard delete by default.
- **DATA-SCH-03b** Soft delete (`deleted_at timestamptz`) only where the business needs undo or
  must keep the record, written in the feature README. Then every query excludes deleted rows
  through one place (a repository method or an ORM filter), and unique constraints become partial
  indexes: `create unique index orders_number_key on orders (number) where deleted_at is null`.
- **DATA-SCH-03c** Personal data that must be erased (GDPR) is deleted or anonymized, even when
  the row is soft-deleted ([SEC-PII-05](../security/personal-data.md)).

## DATA-SCH-04 History

When a feature needs to know what changed, it uses a separate `<table>_history` table (one row per
change, with `changed_at` and `changed_by`) or domain events, written in the same transaction. No
`previous_status`, `old_price` columns.

## DATA-SCH-05 Files

Files go in the project's file storage (disk, SeaweedFS or S3,
[DEP-FILE](../../choices/storage/index.md)), never in the database. One table, `files`,
keeps each file's random key, its status and what is known about it (`file_name`, `content_type`, `size_bytes`). Its columns are in
[DEP-FILE-09](../../choices/storage/uploads.md). Other tables refer to it with a `file_id`. A key
is never reused: a new version of a file gets a new key.

## DATA-SCH-07 Two changes at the same time

A use case reads a row, checks a rule, and saves. Between the reading and the saving, another request can do the same:

| | Request A: cancel | Request B: ship |
|---|---|---|
| 1 | reads `PLACED`: may be cancelled | reads `PLACED`: may be shipped |
| 2 | saves `CANCELLED` | |
| 3 | | saves `SHIPPED`: the customer cancelled, and gets a parcel |

Both followed the rule, and a transaction alone doesn't stop it: Postgres lets both finish. It is rare, so no test and no demo
shows it, and it happens on the busiest day.

- **DATA-SCH-07a** Every use case that saves something **depending on what it read** is protected, in one of these ways:

  | Way | How it works | Use it |
  |---|---|---|
  | **Version column** | `version integer not null default 1`. Saving also checks that the version is still the one that was read, and raises it by one. When it isn't, nothing is saved | With `rich` and `ddd`, and always with Spring Data JPA: on the table of every entity that can be changed |
  | **Row lock** | `select … for update`. The second request waits until the first is done, and then reads the new state | With `simple` (Drizzle, SQLAlchemy) |
  | **One statement** | `update products set stock = stock - 1 where id = … and stock >= 1`, then check that one row changed | For counters: stock, balances, seats |

- **DATA-SCH-07b** A lost race is an expected failure: `409 CONCURRENT_CHANGE` (DES-ERR-03b). The client loads the data again and shows
  it. The backend doesn't simply repeat the save, because the rule has to be checked against the new state.
- **DATA-SCH-07c** Each library does the version check itself, once it knows the column. The repository turns its error into
  `ConcurrentChangeError` (DES-ERR-07b):

  | Library | The version column | Its error |
  |---|---|---|
  | MikroORM | `@Property({ version: true })` | `OptimisticLockError` |
  | SQLAlchemy | `version: Mapped[int] = mapped_column()`, then `__mapper_args__ = {"version_id_col": version}` | `StaleDataError` |
  | Spring Data JPA | `@Version` | `ObjectOptimisticLockingFailureException` |

  It works only when the repository saves by changing the ORM object it has **loaded in the same transaction**. A new ORM object with the
  same ID knows no version.
- **DATA-SCH-07d** MongoDB does this by itself inside a transaction: when a document was changed since the transaction read it, the
  transaction is stopped. So reading and saving belong in the same one (DATA-MONGO-05b).
- **DATA-SCH-07e** When people edit the same long form for minutes, the version is also a field in the API: the client sends back the one it
  got, and an older one gives `CONCURRENT_CHANGE`. For a button such as *Cancel*, that isn't needed.
- **DATA-SCH-07f** Each protected use case has an integration test in which the row changes between reading and saving.

*Checked with two requests at the same moment: Drizzle 0.45 without the lock saved both, and with it refused the second.
MikroORM 7 and SQLAlchemy 2 refused the second with the errors above. Not run: Spring Data JPA.*

## DATA-SCH-08 Work after the commit that must not get lost

Domain events are handled in the same process, after the commit. When the app crashes or is redeployed in the second
between the two, the order is saved and its event is gone. Nothing repeats it, and nothing logs it.

- **DATA-SCH-08a** That is fine when losing it now and then does no harm: clearing a cache, a statistic, a "you may also like" email.
- **DATA-SCH-08b** It isn't fine for money, stock, legal emails, or anything a customer waits for. Then the work is written to a table
  **in the same transaction** as the change (a *transactional outbox*). Either both are saved or neither is:

  ```text
  one transaction:  orders  → PLACED
                    outbox  → { id, type: "OrderPlaced", payload, created_at, processed_at: null }
  a worker:         reads rows without processed_at, does the work, fills in processed_at
  ```

- **DATA-SCH-08c** The worker may do the same row twice, when it crashes just before filling in `processed_at`. So the work must be
  safe to repeat: the row's `id` goes along as the idempotency key.
- **DATA-SCH-08d** The feature README says which of its events use the outbox.
- **DATA-SCH-08e** What reads the table, and carries messages to other apps, is a choice: [`async`](../../choices/async/index.md). With `jobs: database`, the table of the library is the outbox.

## DATA-SCH-06 Apps for several customers

When one deployment has the data of several customers, [`multitenancy`](../../choices/multitenancy/index.md) says how it is kept apart. With `shared-tables`,
every table with customers' data has `organization_id`, and Postgres hides the rows of the others.
