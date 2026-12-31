# Database migrations

**Always applies** to projects with a database.

A migration is a versioned script that changes the database schema. Migrations live in the repo,
run in order, and the database records which have run. Each stack uses its standard tool: Flyway
(Spring Boot), Alembic (FastAPI), and in NestJS the MikroORM Migrator or drizzle-kit, following
the app's data access library ([TECH-DATA-01](../tech-stack/data-access.md)).

## DEP-MIG-01 A one-shot `migrate` service

- Migrations run in a one-shot `migrate` service that uses **the same image as the API**, runs
  the migrations and exits (`restart: "no"`).
- Every app that uses the database waits for it:
  `depends_on: { migrate: { condition: service_completed_successfully } }`.
- Apps never migrate at startup, and CI never touches a server's database.

- The command is the same in every project, so the Compose files know it:

  | Stack | Command | What the project writes |
  |---|---|---|
  | NestJS | `node dist/db/migrate.js` | `src/db/migrate.ts`: starts the migrator of the ORM |
  | FastAPI | `python migrations/migrate.py` | `migrations/migrate.py`: runs `alembic upgrade head`, except when the database is ahead (DEP-MIG-05) |
  | Spring Boot | `java -jar app.jar --spring.flyway.enabled=true --spring.main.web-application-type=none` | `spring.flyway.enabled: false` in `application.yml`, so the app itself never migrates |

## DEP-MIG-02 Two database roles

- `migrate` connects as the **owner** role, which can change the schema.
- Apps connect as a restricted **app** role, which can read and write data but not change the
  schema.

## DEP-MIG-03 Expand → contract

Every migration MUST work with the previous app version, because the old version runs against the
new schema during a deploy and after a rollback. "Uses" means **reads or writes**: a column is only removed when the
previous version does neither.

Renaming `name` to `full_name` therefore takes four releases:

| Release | Migration | The app writes | The app reads |
|---|---|---|---|
| 1 (expand) | Add `full_name`, nullable | Both | `name` |
| 2 (switch) | Copy `name` to `full_name` in every row where they differ | Both | `full_name` |
| 3 (let go) | `name` becomes nullable, `full_name` becomes `NOT NULL` | `full_name` | `full_name` |
| 4 (contract) | Drop `name` | `full_name` | `full_name` |

- **DEP-MIG-03a** The data is copied in release 2 and not in release 1. While release 1 is deployed, the version before it still
  writes only `name`, and those rows would be missed.
- **DEP-MIG-03b** Look for a way without it first. A name that is only wrong in the code is changed in the ORM's mapping, and
  the column keeps its old name. Adding a table or a nullable column takes one release.
- **DEP-MIG-03c** Removing a column takes two: first the app stops using it (and it becomes nullable), then it is dropped.
- **DEP-MIG-03d** Before real users exist (version `0.x`, or a prototype), one release may do it all. It is deployed with the app stopped,
  and a rollback means restoring the backup.

## DEP-MIG-04 No down-migrations in production

Rollback never runs down-migrations ([rollback](../releases/rollback.md)). A wrong migration is fixed with a
new migration (fix forward).

## DEP-MIG-05 `migrate` succeeds when the database is ahead

When an older image's `migrate` runs against a database that already has newer migrations (a
rollback), it MUST exit 0 without changing anything:

| Tool | How |
|---|---|
| Flyway | Default behaviour (newer migrations are ignored) |
| Alembic | The migrate command checks the current revision and skips when it's unknown to the image |
| MikroORM Migrator, Drizzle's migrator | Both run only the migration files not yet recorded in the database. Each app's first rollback rehearsal (DEP-ROLL) confirms an older image exits 0 |

## DEP-MIG-06 Naming and place

Migrations are named and placed as the stack file says (Flyway `V<n>__<what>.sql`, Alembic
`migrations/versions/`). Details are in [rules/data](../data/index.md).
