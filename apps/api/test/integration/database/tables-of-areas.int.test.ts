import { randomUUID } from "node:crypto";
import { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { APP_DATABASE, OWNER_DATABASE } from "../../support/databases.js";
import {
  addRows,
  rowsOfAreas,
} from "../../support/organizations/everything.js";
import { OF_CUSTOMERS, UNPROTECTED } from "../../support/unprotected-tables.js";

/** Reads the catalog of the real database, so a new table is checked without anybody thinking of it. */
const owner = new Client({ connectionString: OWNER_DATABASE });
const app = new Client({ connectionString: APP_DATABASE });
beforeAll(async () => Promise.all([owner.connect(), app.connect()]));
afterAll(async () => Promise.all([owner.end(), app.end()]));

/** A row of each table of an area, without those of the login: these organizations don't exist. */
const addRowsOf = async (organizationId: string) =>
  addRows(organizationId, rowsOfAreas());

/** The areas whose tables all belong to an organization. `public` and `authentication` have others too: row-level-security.int.test.ts. */
const AREAS = "('organizations', 'chat', 'calls')";
const PROTECTION =
  "(organization_id = (current_setting('app.organization_id'::text))::uuid)";

/** Every table of the areas: `t` is the table and `s` its schema. */
const tables = `from pg_class t join pg_namespace s on s.oid = t.relnamespace
  where t.relkind in ('r', 'p') and s.nspname in ${AREAS}`;
/** Every foreign key: `f` is the key, `t` the table and `o` the one that it refers to. */
const foreignKeys = `from pg_constraint f join pg_class t on t.oid = f.conrelid join pg_namespace s on s.oid = t.relnamespace
  join pg_class o on o.oid = f.confrelid where f.contype = 'f' and s.nspname in ${AREAS}`;
const column = (table: string, name: string) =>
  `(select a.attnum from pg_attribute a where a.attrelid = ${table}.oid and a.attname = '${name}')`;

async function namesOf(sql: string): Promise<string[]> {
  const { rows } = await owner.query<{ name: string }>(sql);
  return rows.map(({ name }) => name).toSorted();
}
const tablesThat = async (condition: string) =>
  namesOf(
    `select s.nspname || '.' || t.relname as name ${tables} and ${condition}`,
  );
const foreignKeysThat = async (condition: string) =>
  namesOf(
    `select s.nspname || '.' || f.conname as name ${foreignKeys} and ${condition}`,
  );

const unprotected = Object.keys({ ...UNPROTECTED, ...OF_CUSTOMERS })
  .filter((name) => /^(organizations|chat|calls)\./.test(name))
  .toSorted();

describe("every table of the areas", () => {
  it("is found by this test", async () => {
    expect(await tablesThat("true")).toContain(
      "organizations.organization_standings",
    );
  });

  it("is protected by its organization, also from its owner, or is named with a reason", async () => {
    const wrong = await tablesThat(`not (
      t.relrowsecurity and t.relforcerowsecurity
      and (select count(*) from pg_policy p where p.polrelid = t.oid) = 1
      and exists (select from pg_policy p where p.polrelid = t.oid and p.polname = 'organization'
        and p.polcmd = '*' and p.polpermissive and p.polroles = '{0}'
        and pg_get_expr(p.polqual, p.polrelid) = '${PROTECTION.replaceAll("'", "''")}'
        and p.polwithcheck is null))`);

    expect(wrong).toEqual(unprotected);
  });

  it("knows its organization, and has an index that starts with it", async () => {
    const without = await tablesThat(`not exists (
      select from pg_attribute a join pg_index i on i.indrelid = t.oid and i.indkey[0] = a.attnum and i.indpred is null
      where a.attrelid = t.oid and a.attname = 'organization_id' and a.attnotnull and a.atttypid = 'uuid'::regtype)`);

    expect(without.filter((name) => !unprotected.includes(name))).toEqual([]);
  });

  it("has no code of its own: what changes is told by the app, and not by a trigger", async () => {
    expect(
      await tablesThat(
        "exists (select from pg_trigger g where g.tgrelid = t.oid and not g.tgisinternal)",
      ),
    ).toEqual([]);
  });

  it("writes the values of a fixed set in upper case (DATA-NAME-06)", async () => {
    const { rows } = await owner.query<{ name: string; rule: string }>(
      `select k.conname as name, pg_get_constraintdef(k.oid) as rule from pg_constraint k
       join pg_class t on t.oid = k.conrelid join pg_namespace s on s.oid = t.relnamespace
       where k.contype = 'c' and s.nspname in ${AREAS}`,
    );
    // Only words: a pattern such as '^[a-z]' is no value, and "object" is what Postgres calls a kind of JSON.
    const lower = rows.filter(({ rule }) =>
      /'(?!object')[a-z_]+'::text/.test(rule),
    );

    expect(lower).toEqual([]);
  });
});

describe("every foreign key of the areas", () => {
  it("stays inside its area", async () => {
    expect(await foreignKeysThat("o.relnamespace <> t.relnamespace")).toEqual(
      [],
    );
  });

  it("starts with the organization on both sides, so no row refers to one of somebody else", async () => {
    const ofCustomers = Object.keys(OF_CUSTOMERS).map((name) => `'${name}'`);
    const wrong = await foreignKeysThat(
      `s.nspname || '.' || t.relname not in (${ofCustomers.join(", ")}) and not (f.conkey[1] = ${column("t", "organization_id")} and f.confkey[1] = ${column("o", "organization_id")})`,
    );

    expect(wrong).toEqual([]);
  });

  it("never empties the organization when what it refers to is deleted", async () => {
    const wrong = await foreignKeysThat(
      `f.confdeltype in ('n', 'd') and (f.confdelsetcols is null
         or f.confdelsetcols @> array[${column("t", "organization_id")}])`,
    );

    expect(wrong).toEqual([]);
  });
});

describe("the app's own login", () => {
  const [mine, theirs] = [randomUUID(), randomUUID()];
  let names: string[];
  beforeAll(async () => {
    names = (await tablesThat("true")).filter((t) => !unprotected.includes(t));
    await addRowsOf(mine);
    await addRowsOf(theirs);
  });

  /** What the statement answers for each table, in the organization `mine`. */
  async function forEachTable<T>(
    run: (table: string) => Promise<T>,
  ): Promise<Record<string, T>> {
    const answers: Record<string, T> = {};
    await app.query("begin");
    await app.query("select set_config('app.organization_id', $1, true)", [
      mine,
    ]);
    for (const table of names)
      // oxlint-disable-next-line no-await-in-loop -- one connection
      answers[table] = await run(table);
    await app.query("rollback");
    return answers;
  }

  it("reads its own rows of every table, and no row of another organization", async () => {
    const found = await forEachTable(async (table) => {
      const { rows } = await app.query<{ mine: boolean; theirs: boolean }>(
        `select count(*) filter (where organization_id = $1) > 0 as mine,
           count(*) filter (where organization_id <> $1) > 0 as theirs from ${table}`,
        [mine],
      );
      return rows[0];
    });

    expect(found).toEqual(
      Object.fromEntries(
        names.map((name) => [name, { mine: true, theirs: false }]),
      ),
    );
  });

  it("can't give a row of any table to another organization", async () => {
    const refused = await forEachTable(async (table) => {
      await app.query("savepoint before");
      const error: unknown = await app
        .query(`update ${table} set organization_id = $1`, [theirs])
        .then(
          () => undefined,
          (reason: unknown) => reason,
        );
      await app.query("rollback to savepoint before");
      return error instanceof Error && error.message;
    });

    const wrong = Object.entries(refused).filter(
      ([, message]) => !/row-level security/.test(String(message)),
    );
    expect(wrong).toEqual([]);
    expect(Object.keys(refused)).toEqual(names);
  });
});
