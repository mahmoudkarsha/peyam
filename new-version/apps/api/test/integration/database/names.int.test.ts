import { Client } from "pg";
import { afterAll, beforeAll, expect, it } from "vitest";
import { OWNER_DATABASE } from "../../support/databases.js";

const client = new Client({ connectionString: OWNER_DATABASE });
beforeAll(async () => client.connect());
afterAll(async () => client.end());

const OURS =
  "n.nspname not in ('pg_catalog', 'information_schema', 'pg_toast')";
/** Whose names aren't ours: what MikroORM keeps about migrations. */
const FOREIGN = ["mikro_orm_migrations"];

/** Names that the guide itself prescribes against its own rules. Nothing else belongs here. */
const PRESCRIBED: Readonly<Record<string, readonly string[]>> = {
  singular: ["outbox", "inbox", "audit_log"],
  // A message says itself when it was sent, and what is in the audit log never changes.
  "without created_at and updated_at": ["outbox", "audit_log"],
  "time without _at": ["audit_log.at"],
  // One row, which can't become two.
  "id that isn't a uuid": ["platform_settings", "platform_settings.id"],
};

/** Rows of `select … as name`, without what the guide prescribes itself. */
async function namesOf(sql: string, rule = ""): Promise<string[]> {
  const { rows } = await client.query<{ name: string }>(sql);
  const allowed = [...FOREIGN, ...(PRESCRIBED[rule] ?? [])];
  return rows
    .map(({ name }) => name)
    .filter((name) => !allowed.includes(name.replace(/^public\./, "")))
    .toSorted();
}

const tables = (condition: string) =>
  `select n.nspname || '.' || c.relname as name from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where ${OURS} and c.relkind in ('r', 'p') and ${condition}`;

const columns = (condition: string) =>
  `select case n.nspname when 'public' then '' else n.nspname || '.' end || c.relname || '.' || a.attname as name
   from pg_attribute a join pg_class c on c.oid = a.attrelid join pg_namespace n on n.oid = c.relnamespace
   where ${OURS} and c.relkind in ('r', 'p') and a.attnum > 0 and not a.attisdropped
     and c.relname not in ('${FOREIGN.join("', '")}') and ${condition}`;

it("writes every name in snake_case (DATA-NAME-01)", async () => {
  const pattern = "'^[a-z][a-z0-9]*(_[a-z0-9]+)*$'";
  expect(await namesOf(tables(`c.relname !~ ${pattern}`))).toEqual([]);
  expect(await namesOf(columns(`a.attname !~ ${pattern}`))).toEqual([]);
});

it("names tables in the plural", async () => {
  const found = await namesOf(
    tables(String.raw`c.relname !~ '(s|data|people|children|criteria)$'`),
    "singular",
  );
  expect(found).toEqual([]);
});

it("gives every table an id of the type uuid, created_at and updated_at", async () => {
  const has = (column: string, type: string) =>
    `exists (select from pg_attribute a where a.attrelid = c.oid and a.attname = '${column}' and a.atttypid = '${type}'::regtype)`;
  // A table that joins two others has their IDs as its key, and needs nothing else.
  const isJoin = `exists (select from pg_constraint k where k.conrelid = c.oid and k.contype = 'p' and cardinality(k.conkey) > 1)`;
  expect(
    await namesOf(
      tables(`not ${has("id", "uuid")} and not ${isJoin}`),
      "id that isn't a uuid",
    ),
  ).toEqual([]);
  const withoutTimes = await namesOf(
    tables(
      `not ${isJoin} and not (${has("created_at", "timestamptz")} and ${has("updated_at", "timestamptz")})`,
    ),
    "without created_at and updated_at",
  );
  expect(withoutTimes).toEqual([]);
  const otherIds = await namesOf(
    columns(
      // A boolean such as `requires_user_id` says something about an ID, and isn't one.
      "(a.attname = 'id' or a.attname like '%\\_id') and a.atttypid not in ('uuid'::regtype, 'boolean'::regtype)",
    ),
    "id that isn't a uuid",
  );
  // The audit log takes the ID of an account or a job, and the login library has names of its own.
  const ofOthers = [
    "audit_log.about_id",
    "audit_log.actor_id",
    "accounts.account_id",
    "accounts.provider_id",
  ];
  expect(otherIds.filter((name) => !ofOthers.includes(name))).toEqual([]);
});

it("names times _at, days _date, and booleans without is_", async () => {
  const times = await namesOf(
    columns(
      "a.atttypid = 'timestamptz'::regtype and a.attname not like '%\\_at'",
    ),
    "time without _at",
  );
  expect(times).toEqual([]);
  const wrong = columns(
    `(a.atttypid = 'timestamp'::regtype
      or (a.attname like '%\\_at' and a.atttypid <> 'timestamptz'::regtype)
      or (a.atttypid = 'date'::regtype and a.attname not like '%\\_date')
      or a.attname ~ '^(is|has)_'
      or a.atttypid in ('money'::regtype, 'float4'::regtype, 'char'::regtype, 'varchar'::regtype))`,
  );
  expect(await namesOf(wrong)).toEqual([]);
});

it("keeps money as whole numbers with its currency next to it (DATA-NAME-02d)", async () => {
  const wrong = columns(
    `(a.attname like '%\\_amount' and not (
        a.atttypid = 'bigint'::regtype and exists (
          select from pg_attribute b where b.attrelid = c.oid and b.attname = regexp_replace(a.attname, '_amount$', '_currency')))
      or a.attname like '%\\_amount\\_micros' and a.atttypid <> 'bigint'::regtype)`,
  );
  expect(await namesOf(wrong)).toEqual([]);
});

it("names constraints and indexes after their table and columns", async () => {
  const constraints = `select t.relname || ': ' || x.conname as name from pg_constraint x
    join pg_class t on t.oid = x.conrelid join pg_namespace n on n.oid = t.relnamespace
    where ${OURS} and t.relname not in ('${FOREIGN.join("', '")}') and x.contype <> 'n'
      and x.conname !~ ('^' || t.relname || '(_[a-z0-9_]+)?_' || case x.contype
        when 'p' then 'pkey' when 'f' then 'fkey' when 'u' then 'key' when 'c' then 'check' when 't' then 'check' else 'excl' end || '$')`;
  expect(await namesOf(constraints)).toEqual([]);
  const indexes = `select t.relname || ': ' || i.relname as name from pg_index x
    join pg_class i on i.oid = x.indexrelid join pg_class t on t.oid = x.indrelid join pg_namespace n on n.oid = t.relnamespace
    where ${OURS} and t.relname not in ('${FOREIGN.join("', '")}') and t.relkind in ('r', 'p')
      and not exists (select from pg_constraint c where c.conindid = x.indexrelid)
      and i.relname !~ ('^' || t.relname || '_[a-z0-9_]+_' || case when x.indisunique then 'key' else 'idx' end || '$')`;
  expect(await namesOf(indexes)).toEqual([]);
});

it("has an index for every foreign key (DATA-SCH-02b)", async () => {
  // It starts with all columns of the key, or with the one that isn't the organization.
  const withoutIndex = `select t.relname || ': ' || x.conname as name from pg_constraint x
    join pg_class t on t.oid = x.conrelid join pg_namespace n on n.oid = t.relnamespace
    where ${OURS} and x.contype = 'f' and not exists (
      select from pg_index i where i.indrelid = t.oid and (
        i.indkey[0] = x.conkey[cardinality(x.conkey)]
        or (i.indkey::int2[])[0:cardinality(x.conkey) - 1] @> x.conkey))`;
  expect(await namesOf(withoutIndex)).toEqual([]);
});
