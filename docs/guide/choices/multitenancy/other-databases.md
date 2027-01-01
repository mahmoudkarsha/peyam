# Other Databases

Part of [Multitenancy](index.md). How organizations are kept apart where Postgres's row-level security isn't available. These rules hold for `shared-tables`,
and also for `schema-per-organization` and `database-per-organization` when a backend has one of these databases next to Postgres.

## How it works

| Database | Who does the guarding |
|---|---|
| `postgres`, `pgvector` | Postgres ([shared tables](shared-tables.md)) |
| `timescale` | Postgres, for normal tables. A view, for compressed ones |
| `mongodb` | A plugin in our code: MongoDB can't do it for us |
| `valkey`, `redis`, `arcadedb`, `memgraph` | One class in our code that all queries go through |

A guard in our own code is weaker than one in the database: code can go around it. When the customers' contracts demand more, use `postgres`, or
`deployment-per-organization`.

## TENANT-TIME-01 TimescaleDB: a view in front of the table

TimescaleDB refuses row-level security on compressed tables, and also on tables with a continuous aggregate. Switched on in the other order, it says
"not supported" as well. So the table goes where the app can't reach it, and the app gets a view that shows one organization:

```sql
create schema storage; -- the app has no rights here
create table storage.readings (organization_id uuid not null, sensor_id uuid not null, at timestamptz not null, value double precision);
select create_hypertable('storage.readings', by_range('at'));
alter table storage.readings
  set (timescaledb.compress, timescaledb.compress_segmentby = 'organization_id, sensor_id');

create view readings with (security_barrier) as
  select * from storage.readings
  where organization_id = current_setting('app.organization_id')::uuid
  with check option;
```

- **TENANT-TIME-01a** The app reads and writes `readings` as if it were the table, inside the same `run` ([TENANT-SHARED-03](shared-tables.md)). `with check
  option` refuses rows for another organization.
- **TENANT-TIME-01b** `organization_id` is the first column of `compress_segmentby`. Compressed data is then found by index.
- **TENANT-TIME-01c** Continuous aggregates are in `storage` too, each with a view like this one.
- **TENANT-TIME-01d** The test of TENANT-SHARED-04 leaves the schema `storage` out, and checks that `shop_app` has no `usage` on it.

## TENANT-MONGO-01 MongoDB: a plugin on every schema

`shared/database/by-organization.ts`:

```ts
import { AsyncLocalStorage } from "node:async_hooks";
import { type Query, type Schema, Types } from "mongoose";

const current = new AsyncLocalStorage<Types.UUID>();

/** Runs work for one organization. Every query inside it sees only that organization's documents. */
export const inOrganization = <T>(organizationId: string, work: () => Promise<T>): Promise<T> =>
  current.run(new Types.UUID(organizationId), async () => work());

function organization(): Types.UUID {
  const id = current.getStore();
  if (id === undefined) throw new Error("This query doesn't say for which organization it is (TENANT-MONGO-01)");
  return id;
}

function refuse(what: string): never {
  throw new Error(`${what} can't be limited to one organization (TENANT-MONGO-01)`);
}

/** Nobody gives a document to another organization. */
function checkUpdate(update: unknown): void {
  if (Array.isArray(update)) refuse("An update with a pipeline");
  const fields = Object.entries(update ?? {}).flatMap(([name, value]) => [name, ...Object.keys(value ?? {})]);
  if (fields.includes("organization_id")) refuse("An update of organization_id");
}

const LIMITED = ["find", "findOne", "countDocuments", "distinct", "deleteOne", "deleteMany", "findOneAndDelete"] as const;
const UPDATES = ["updateOne", "updateMany", "findOneAndUpdate"] as const;
const REFUSED = ["replaceOne", "findOneAndReplace", "estimatedDocumentCount"] as const;
const asQuery = { document: false, query: true } as const;

/** A Mongoose plugin for every collection with customers' data: adds the organization to each query and each saved document. */
export function byOrganization(schema: Schema): void {
  schema.add({ organization_id: { type: "UUID", required: true, immutable: true } });
  schema.pre("validate", function () {
    if (this.isNew) this.set("organization_id", organization());
  });
  schema.pre("save", function () {
    this.$where = { ...this.$where, organization_id: organization() };
  });
  for (const name of LIMITED) {
    schema.pre(name as "find", asQuery, function (this: Query<unknown, unknown>) {
      this.and([{ organization_id: organization() }]);
    });
  }
  for (const name of UPDATES) {
    schema.pre(name as "updateOne", asQuery, function (this: Query<unknown, unknown>) {
      checkUpdate(this.getUpdate());
      this.and([{ organization_id: organization() }]);
    });
  }
  for (const name of REFUSED) schema.pre(name as "replaceOne", asQuery, () => refuse(`${name}()`));
  schema.pre("aggregate", () => refuse("aggregate()"));
  schema.pre("insertMany", () => refuse("insertMany()"));
  schema.pre("bulkWrite", () => refuse("bulkWrite()"));
}
```

- **TENANT-MONGO-01a** Every schema with customers' data has `schema.plugin(byOrganization)`. A test goes through `mongoose.models` and names the ones without
  it, except for a list in the test.
- **TENANT-MONGO-01b** The unit of work calls `inOrganization(organizationId, work)`. Queries are awaited inside it.
- **TENANT-MONGO-01c** What the plugin can't limit, it refuses, such as `aggregate()`. A report that needs it uses `Model.collection.aggregate()` in a
  repository, and its first step is `{ $match: { organization_id } }`. `Model.collection` goes around the plugin, so nothing else uses it.
- **TENANT-MONGO-01d** `organization_id` comes first in every index, and unique indexes include it.

## TENANT-OTHER-01 Key-value stores and graphs

- **TENANT-OTHER-01a** One class makes all keys or runs all queries, and takes the organization as its first parameter. Nothing else has the connection.
- **TENANT-OTHER-01b** In a graph, every node has `organizationId`, and a query starts from nodes of that organization. Relationships never go from one
  organization to another. The test of [TENANT-06](index.md) covers every query.

## Checked with

(2026-12-24)

- *TimescaleDB 2.32.3 with 20,000 rows in compressed chunks: the app saw only its own, couldn't open the table or a chunk, and couldn't write for another
  organization. The index was used. The same for a continuous aggregate.*
- *MongoDB 8.0.34 with Mongoose: reading, changing, deleting, replacing, moving and upserting documents of the other organization, saving one that was loaded
  elsewhere, a forgotten organization, and 300 requests at once.*

Not checked: the rules for key-value stores and graphs.
