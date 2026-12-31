# Shared Tables

Part of [Multitenancy](index.md). Setting: `multitenancy: shared-tables`. For Postgres, also with pgvector. For the others, see
[other databases](other-databases.md).

## How it works

All customers are in the same tables, and a column says whose row it is. Postgres itself filters the rows. This is called **row-level security** (RLS).

1. The app starts a transaction and says: "this is for Acme".
2. Any query in it, also `select * from orders` without a filter, finds only Acme's rows.
3. The transaction ends, and Postgres forgets it. The connection goes back to the pool, and the next request can be for Globex.

```mermaid
sequenceDiagram
  participant app as Backend
  participant db as Postgres
  app->>db: begin, app.organization_id = Acme
  app->>db: select * from orders
  db-->>app: only Acme's orders
  app->>db: commit
  app->>db: select * from orders
  db-->>app: error: which organization?
```

## TENANT-SHARED-01 Every table with customers' data

```sql
create table orders (
  organization_id uuid not null references organizations (id),
  id uuid primary key,
  number text not null,
  unique (organization_id, id),
  constraint orders_organization_id_number_key unique (organization_id, number)
);

alter table orders enable row level security, force row level security;
create policy organization on orders
  using (organization_id = current_setting('app.organization_id')::uuid);
```

- **TENANT-SHARED-01a** `organization_id uuid not null` is in every such table, also in the lines of an order. It comes first in indexes and unique
  constraints. "Order number 7" is unique within Acme, not in the whole app: otherwise an error message would tell that somebody else has it.
- **TENANT-SHARED-01b** `enable` and `force`, always both. Without `force`, the table's owner sees everything, and so does every view the owner made.
- **TENANT-SHARED-01c** The policy has no `, true` in `current_setting`. A forgotten organization is then an error, and not an empty list that nobody
  notices.
- **TENANT-SHARED-01d** Migration tools don't write `force` and the policy by themselves. They are added by hand to the migration that makes the table.

## TENANT-SHARED-02 References include the organization

Postgres does **not** apply row-level security when it checks a foreign key. With a simple `references orders (id)`, Acme could attach a note to an order of
Globex. So the reference has both columns:

```sql
foreign key (organization_id, order_id) references orders (organization_id, id)
```

That is what `unique (organization_id, id)` above is for.

## TENANT-SHARED-03 The unit of work sets it

In NestJS, `runFor` of the [template](../../rules/tech-stack/templates/nestjs/database/unit-of-work.ts) does it, for Drizzle and MikroORM: the first statement in each transaction is
`select set_config('app.organization_id', $1, true)`.

| Library | The first line in the transaction |
|---|---|
| SQLAlchemy | `await session.execute(text("select set_config('app.organization_id', :id, true)"), {"id": str(organization_id)})` in `sessions.begin()` |
| Spring | The same `select set_config(…)` with a `JdbcClient`, first in the `@Transactional` method |

- **TENANT-SHARED-03a** The last parameter is always `true`: only for this transaction. With `false`, it stays on the connection, and the next request, of
  another customer, gets it.
- **TENANT-SHARED-03b** The value is a parameter, never put into the SQL text.
- **TENANT-SHARED-03c** Queries still have the condition when it helps to read them. The protection doesn't depend on it.

## TENANT-SHARED-04 A test finds the table that was forgotten

An integration test runs this after the migrations, and expects no rows:

```sql
select c.relname
from pg_class c
join pg_attribute a on a.attrelid = c.oid and a.attname = 'organization_id' and not a.attisdropped
where c.relkind in ('r', 'p')
  and not (c.relrowsecurity and c.relforcerowsecurity and exists (select from pg_policy p where p.polrelid = c.oid))
  and c.relname not in ('members', 'invitations', 'organization_roles', 'outbox');
```

- **TENANT-SHARED-04a** The exceptions are in the test, and each has a reason. The login reads `members`, `invitations` and `organization_roles` before an
  organization is chosen. The worker reads the [`outbox`](../../rules/data/schema-design.md) of everybody, and sends them on. The receiver then opens a `runFor`.
- **TENANT-SHARED-04b** A second test looks for tables without the column. Its exceptions are the ones that are the same for everybody, such as `countries`.

## TENANT-SHARED-05 Views

- **TENANT-SHARED-05a** A view is made with `with (security_invoker = true)`: it then sees what the caller sees.
- **TENANT-SHARED-05b** A **materialized view** can't be protected: it shows the rows of all customers to everybody who may read it. The app gets no rights
  on it, but on a view in front of it, as for [TimescaleDB](other-databases.md).

## TENANT-SHARED-06 Migrations that change rows

`force` also stops the owner, who runs the migrations. A migration that fills a column for all customers lifts it for a moment:

```sql
alter table orders no force row level security;
update orders set currency = 'EUR' where currency is null;
alter table orders force row level security;
```

- **TENANT-SHARED-06a** All of it is in one transaction. Then it can't stay open when the migration fails, and the app is protected all the time: `no force`
  is only for the owner.
- **TENANT-SHARED-06b** The table is locked until it is done. A large one is filled in a job instead, one organization at a time (TENANT-04c).

## Checked with

Postgres 17.11 (2026-12-24), as the app's login, with two organizations:

- *Reading, changing, deleting and adding rows of the other one, moving a row to it, switching the protection off, `truncate`: refused, or nothing was found.*
- *A forgotten organization: an error, also on a connection that another request had used just before.*
- *600 requests at once over 3 connections with Drizzle, some stopping with an error, and 300 each with MikroORM and SQLAlchemy: no wrong row.*
- *With 200,000 organizations in the table, Postgres used the index.*

Not checked: Spring.
