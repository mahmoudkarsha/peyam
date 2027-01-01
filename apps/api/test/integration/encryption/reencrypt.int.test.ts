import { randomUUIDv7 } from "node:crypto";
import { Client } from "pg";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import {
  ENCRYPTED_COLUMNS,
  type EncryptedColumn,
} from "@/shared/encryption/encrypted-columns.js";
import { EncryptionKeys } from "@/shared/encryption/encryption-keys.js";
import { reencryptDatabase } from "@/shared/encryption/reencrypt-command.js";
import { reencrypt } from "@/shared/encryption/reencrypt.js";
import { SecretBox } from "@/shared/encryption/secret-box.js";
import { startApp, type TestApp } from "../../support/app.js";
import { APP_DATABASE, OWNER_DATABASE } from "../../support/databases.js";

const TABLE = "example.sealed_things";
const COLUMN: EncryptedColumn = {
  table: TABLE,
  column: "value_ciphertext",
  isPerOrganization: true,
};
const first: [number, Buffer] = [1, Buffer.alloc(32, 1)];
const newKeys = new EncryptionKeys(
  new Map([first, [2, Buffer.alloc(32, 2)]]),
  2,
);
const old = new SecretBox(new EncryptionKeys(new Map([first]), 1));
const box = new SecretBox(newKeys);

let test: TestApp;
let uow: UnitOfWork;
const owner = new Client({ connectionString: OWNER_DATABASE });

beforeAll(async () => {
  test = await startApp({ receives: false });
  uow = test.app.get(UnitOfWork);
  await owner.connect();
  await owner.query(`
    create table ${TABLE} (
      id uuid constraint sealed_things_pkey primary key,
      organization_id uuid not null,
      value_ciphertext text
    );
    grant select, insert, update, delete on ${TABLE} to peyam_app;
    alter table ${TABLE} enable row level security, force row level security;
    create policy organization on ${TABLE}
      using (organization_id = current_setting('app.organization_id')::uuid);
  `);
});
afterAll(async () => {
  await owner.query(`drop table if exists ${TABLE}`);
  await owner.end();
  await test.app.close();
});

const place = (id: string, organizationId: string) => ({
  table: TABLE,
  column: "value_ciphertext",
  id,
  organizationId,
});

/** Rows with a value of the old key, `value-0` and so on. */
async function seed(organizationId: string, count: number): Promise<string[]> {
  const ids = Array.from({ length: count }, () => randomUUIDv7());
  const values = ids.map((id, index) =>
    old.seal(`value-${String(index)}`, place(id, organizationId)),
  );
  await uow.runFor(organizationId, async () =>
    uow.query(
      `insert into ${TABLE} select id::uuid, $1, value
       from json_to_recordset($2) as t(id text, value text)`,
      [
        organizationId,
        JSON.stringify(ids.map((id, i) => ({ id, value: values[i] }))),
      ],
    ),
  );
  return ids;
}

async function stored(organizationId: string): Promise<Map<string, string>> {
  const rows = await uow.runFor(organizationId, async () =>
    uow.query<{ id: string; value: string }>(
      `select id, value_ciphertext as value from ${TABLE} where value_ciphertext is not null`,
    ),
  );
  return new Map(rows.map(({ id, value }) => [id, value]));
}

it("knows every encrypted column of the database", async () => {
  const { rows } = await owner.query<{ known: string }>(`
    select c.table_schema || '.' || c.table_name || '.' || c.column_name || ' ' || exists (
      select 1 from information_schema.columns o where o.table_schema = c.table_schema
        and o.table_name = c.table_name and o.column_name = 'organization_id')::text as known
    from information_schema.columns c
    where c.column_name ~ '_(ciphertext|encrypted)$' and c.table_name <> 'sealed_things'
  `);
  const listed = ENCRYPTED_COLUMNS.map(
    (c) => `${c.table}.${c.column} ${String(c.isPerOrganization)}`,
  );

  expect(listed.toSorted()).toEqual(rows.map((r) => r.known).toSorted());
});

it("writes the values of every organization with the new key, once, and reports what it can't read", async () => {
  const one = await test.people.organization();
  const two = await test.people.organization();
  const many = await seed(one, 205);
  const [moved = "", source = ""] = await seed(two, 2);
  // A value copied from another row is as unreadable there as one without a key.
  await uow.runFor(two, async () =>
    uow.query(
      `update ${TABLE} set value_ciphertext = (select value_ciphertext from ${TABLE} where id = $1)
       where id = $2`,
      [source, moved],
    ),
  );
  const settings = {
    databaseUrl: APP_DATABASE,
    keys: newKeys,
    columns: [COLUMN],
  };

  const [result] = await reencryptDatabase(settings);

  expect(result).toMatchObject({
    reencrypted: 206,
    unreadable: [moved],
    left: 1,
  });
  const after = await stored(one);
  const read = many.map((id) => box.open(after.get(id) ?? "", place(id, one)));
  expect(read).toEqual(many.map((_id, index) => `value-${String(index)}`));
  const [again] = await reencryptDatabase(settings);
  expect(again).toMatchObject({ reencrypted: 0, unreadable: [moved] });
  expect(await stored(one)).toEqual(after);
});

it("leaves a value that was saved after it was read", async () => {
  const organization = await test.people.organization();
  const [id = ""] = await seed(organization, 1);
  const saved = old.seal("newer", place(id, organization));
  const query = uow.query.bind(uow);
  const spy = vi
    .spyOn(uow, "query")
    .mockImplementation(async (text, values) => {
      const rows = await query(text, values);
      if (text.startsWith("select id")) {
        spy.mockRestore();
        // Another connection, as another request would have.
        await owner.query("begin");
        await owner.query(
          "select set_config('app.organization_id', $1, true)",
          [organization],
        );
        await owner.query(
          `update ${TABLE} set value_ciphertext = $1 where id = $2`,
          [saved, id],
        );
        await owner.query("commit");
      }
      return rows;
    });

  const [result] = await reencrypt({
    uow,
    box,
    columns: [COLUMN],
    organizationIds: [organization],
  });

  expect(result).toMatchObject({ reencrypted: 0, unreadable: [], left: 1 });
  expect((await stored(organization)).get(id)).toBe(saved);
});
