# Expected problems

Part of [Adopting the guide](index.md). The lead agent goes through this list before the plan is written. What fits becomes a question for the developer
([ADOPT-PLAN-03](plan.md)), or a line under *Expected problems* in the plan.

## The biggest ones first

Ask about these on the first day. Each of them can stop a migration.

| Problem | How to find out | What to do |
|---|---|---|
| **The app's signing key is lost** | Can the developer make an update of the Android app today? | Without the same key and the same application ID, no phone accepts the update: everybody has to install the app again. Look for the key first ([signing](../distribution/android-signing.md)) |
| **The database is of a kind that the guide doesn't have**, such as MySQL | The old settings | Changing it is a project of its own, with its own risk. Do it before or after, never together. Until then an ADR, and Compose and backups for it are written by hand |
| **Another program uses the same database** | The database's logins and open connections, not the code | It breaks when the database moves. It has to be moved too, or gets an API first |
| **Nobody can start the old version** | Try it on the first day | Nothing can be compared. Repair that first, or stop here |

## The database

The new version takes over the schema **as it is**. Names that the guide would write differently stay, and the code maps them (DEP-MIG-03b). They can be renamed later, one at a time
([expand and contract](../../rules/migrations/index.md)).

### The first migration

It makes this schema in an empty database, for tests and for new developers. Postgres writes it itself, with everything that only the database knows:

```bash
pg_dump --schema-only --no-owner --no-privileges "$OLD_DATABASE_URL" |
  sed -E '/^\\(un)?restrict /d; /set_config\(.search_path/d' > old-schema.sql
```

`sed` takes out two things that only `psql` needs. With the second one, the migration tool would not find its own list any more.

Don't let the ORM write this migration from its models, because it knows only what they say. In our trial, MikroORM's `--initial` left out a check, two indexes, a view and a trigger, and gave a foreign key `on delete set null`, which it never had. It also counts as done only
in the database where it was created, not in production.

In the real database, everything is there already. So there the first migration must **count as done without running**:

| Tool | The first migration | On the real database |
|---|---|---|
| MikroORM | A blank one (`mikro-orm migration:create --blank`) that runs the file | The migrate script enters it as done ([below](#the-migrate-script-knows-the-old-database)) |
| Drizzle | `drizzle-kit pull` writes the tables for the code, and a `0000_….sql` that is only a comment and knows no triggers or functions. Replace its content with the file | The migrate script enters it as done ([below](#the-migrate-script-knows-the-old-database)) |
| Alembic | `alembic revision` that runs the file with `op.get_bind().exec_driver_sql(…)` | `alembic stamp <revision>`, once |
| Flyway | `V1__old_schema.sql` is the file | `spring.flyway.baseline-on-migrate=true`, for this one time: later it would hide that somebody took the wrong database |

Then compare. Nothing may come out:

```bash
schema() { pg_dump --schema-only --no-owner --no-privileges --exclude-table '*migrations*' "$1" | grep -Ev '^\\(un)?restrict '; }
diff <(schema "$OLD_DATABASE_URL") <(schema "$NEW_DATABASE_URL")     # the same pg_dump for both
```

Two notes: `--exclude-table` names the tool's own list (`alembic_version`, `flyway_schema_history`; for Drizzle `--exclude-schema drizzle`). And with two versions of Postgres, the comment
with the version differs.

**Let the ORM write no migration before the last module is moved.** It compares the database with the models, and deletes what has none: MikroORM and Alembic wanted to drop the tables of all modules that weren't
moved yet. Afterwards, read the first one it writes. What it wants to change is missing in the models: the names of keys and indexes, a check, what happens on delete.

### The migrate script knows the old database

MikroORM, `src/db/migrate.ts`. `Customers` stands for any table of the old version:

```ts
const orm = await MikroORM.init(databaseConfig());
const [old] = await orm.em.execute(`SELECT to_regclass('public."Customers"') IS NOT NULL AS exists`);
if (old.exists && (await orm.migrator.getExecuted()).length === 0) {
  await orm.migrator.getStorage().logMigration({ name: "Migration20261225000000_old_schema" });
}
await orm.migrator.up();
await orm.close();
```

Drizzle has no command for it, so the script writes the line that Drizzle's migrator looks for:

```ts
const db = drizzle(process.env.DATABASE_URL);
const migrations = { migrationsFolder: "migrations" };
const { rows: [old] } = await db.execute(sql`SELECT to_regclass('public."Customers"') IS NOT NULL
  AND to_regclass('drizzle.__drizzle_migrations') IS NULL AS "isOld"`);
if (old.isOld) {
  const [first] = readMigrationFiles(migrations); // from "drizzle-orm/migrator"
  await db.execute(sql`CREATE SCHEMA IF NOT EXISTS drizzle`);
  await db.execute(sql`CREATE TABLE drizzle.__drizzle_migrations (id SERIAL PRIMARY KEY, hash text NOT NULL, created_at bigint)`);
  await db.execute(sql`INSERT INTO drizzle.__drizzle_migrations (hash, created_at) VALUES (${first.hash}, ${first.folderMillis})`);
}
await migrate(db, migrations);
await db.$client.end();
```

Both can stay after the replacement: with a line in the list, they do nothing.

### What else goes wrong with data

| Problem | What to do |
|---|---|
| The new Postgres is newer | A dump of the old one can be restored into a newer one. The rehearsal shows it |
| The old dump names an owner that the new database doesn't have, or everything belongs to the administrator and the app may not read it | Restore it for the new owner, with the command in [ADOPT-REPLACE-04](replacement.md). `backup restore` of the new version stops at the old owner |
| Rows that break a rule, such as an order without a customer | Count them. The developer decides: repair, or leave the column nullable. Never delete them quietly |
| Triggers, views, functions that only the database knows | They are in `old-schema.sql`. They belong to the list of modules too |
| Times without a zone | Find out which zone was meant, and write it down. Don't change the column during the migration. **Three settings** decide what comes out, and each one alone moves every time by hours: `TZ` of the app, `SHOW timezone` of the old database, which is not in a dump (`ALTER DATABASE shop SET timezone TO 'Europe/Berlin'`), and the ORM: MikroORM reads such times as UTC, until `forceUtcTimezone: false` |
| A query in plain SQL gives other types than a model | MikroORM gives a `timestamp` as text there, and the old `pg` gave a date. [Compare both versions](tests-first.md) finds it |

## Logins

| Problem | What to do |
|---|---|
| Passwords are stored in another way than Better Auth's | Keep them, and nobody has to set a new one. Each user gets a line in `users`, and one in `accounts` with `provider_id: credential` and the old hash, marked: `old:…`. Better Auth takes a function of your own, `emailAndPassword.password.verify` ([set-up](../authentication/in-backend.md)). It checks the marked ones the old way, and gives **all others to `verifyPassword`** from `better-auth/crypto`. Without that, no new user can log in |
| Sessions of the old version | Everybody logs in once more. Tell them before |
| Permissions that are spread over the code, such as `if (user.id === 1)` | Write all of them into a table with the developer. Every line gets a test |

## The API and its clients

| Problem | What to do |
|---|---|
| Apps on phones still call the old addresses for months | They stay exactly the same, with their fields and error answers. The guide's format comes with a new version of the API ([versioning](../../rules/api/versioning.md)) |
| Others call it: webhooks, partners, a spreadsheet | The log of 30 days shows who. The address and the answer stay |
| Addresses of pages that people have saved, or that are in old emails | The same path, or a redirect |
| `null` or missing, `10` or `"10.00"`, another order of equal rows | [Compare both versions](tests-first.md) |

## Everything around it

| Problem | What to do |
|---|---|
| Uploaded files on the server's disk | They move together with the database, on the same evening. Addresses of files that people have must still work |
| Cron jobs that are only on the server | `crontab -l` for every user. Each one is a module of the plan |
| Names of variables are different | A table in the plan: old name, new name. Never the values |
| Secrets in the old git history | They count as known to everybody. Change them (SEC-SECRET). `verify.sh` in the new folder finds them too, because it reads the history of the whole repo |
| The new version puts another order on equal rows, such as two products with the same name | The old one had no order for them either: it changes with every update. Add the ID as the last thing to sort by, in the new version |
| The old version's tools check the new folder, or build it into their image | Exclude it (ADOPT-PLAN-02c) |
| The new version needs more memory or disk than the old one | Measure in the rehearsal. For an evening, both are on the disk |
| "Can we quickly add this one feature?" | Yes, after the replacement (ADOPT-MOVE-05) |

*Checked (2026-12-25), on a made-up shop with Express and Postgres 16 that moved to NestJS and Postgres 17: with MikroORM 7.2, Drizzle 0.45 (drizzle-kit 0.31) and Alembic 1.20, the first migration made the same schema in an
empty database, and counted as done in one that had the tables already. For Drizzle, a second migration then ran. The three settings for times, one after the other. Old passwords (scrypt) and a new user with Better Auth 1.7.32. **Not tried**: Flyway (only its
documentation), extensions, another program that uses the database, databases that aren't Postgres, and everything about phones.*
