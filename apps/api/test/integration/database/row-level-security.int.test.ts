import { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { startApp, type TestApp } from "../../support/app.js";
import { OWNER_DATABASE } from "../../support/databases.js";
import { ExampleAreaModule } from "../../support/example-area/index.js";
import type { Member } from "../../support/people.js";
import { OF_CUSTOMERS, UNPROTECTED } from "../../support/unprotected-tables.js";

const owner = new Client({ connectionString: OWNER_DATABASE });
let test: TestApp;
let mia: Member;
let tom: Member;
let noteOfMia: string;
beforeAll(async () => {
  await owner.connect();
  test = await startApp({ imports: [ExampleAreaModule] });
  mia = await test.people.member("owner");
  tom = await test.people.member("owner");
  const answer = await mia.post("/v1/notes", { title: "Of Mia" });
  noteOfMia = (answer.body as { id: string }).id;
});
afterAll(async () => {
  await test.app.close();
  await owner.end();
});

/** They belong to nobody in particular. Whoever adds one says here why. */
const OF_NO_ORGANIZATION = [
  // People can be in several organizations, or in none.
  "public.users",
  "public.sessions",
  "public.accounts",
  "public.verifications",
  "public.two_factors",
  // Above the organizations.
  "public.customers",
  "public.organizations",
  "public.platform_settings",
  // What super admins set for the whole installation.
  "public.platform_limits",
  "public.mail_settings",
  // Invitations to create an account, before there is any organization.
  "authentication.account_invitations",
  // Who asked to be deleted: IDs of accounts, and dates.
  "authentication.erasures",
  // Accounts whose first password somebody else chose.
  "authentication.vouched_accounts",
  // Browsers and phones of a login: a person in two organizations has one phone. Every query names the person.
  "chat.push_registrations",
  // IDs of messages, and nothing in them.
  "public.inbox",
  "public.mikro_orm_migrations",
  ...Object.keys(OF_CUSTOMERS),
];

const TABLES = `from pg_class c join pg_namespace n on n.oid = c.relnamespace
  left join pg_attribute a on a.attrelid = c.oid and a.attname = 'organization_id' and not a.attisdropped
  where c.relkind in ('r', 'p') and n.nspname not in ('pg_catalog', 'information_schema', 'pg_toast')`;

describe("every table of customers' data", () => {
  it("is protected, also from its owner", async () => {
    const { rows } = await owner.query<{ name: string }>(
      `select n.nspname || '.' || c.relname as name ${TABLES} and a.attname is not null
         and not (c.relrowsecurity and c.relforcerowsecurity
           and exists (select from pg_policy p where p.polrelid = c.oid))
         and n.nspname || '.' || c.relname <> all ($1)`,
      [Object.keys(UNPROTECTED)],
    );

    expect(rows).toEqual([]);
  });

  it("knows its organization", async () => {
    const { rows } = await owner.query<{ name: string }>(
      `select n.nspname || '.' || c.relname as name ${TABLES} and a.attname is null
         and n.nspname || '.' || c.relname <> all ($1)`,
      [OF_NO_ORGANIZATION],
    );

    expect(rows).toEqual([]);
  });
});

describe("the app's own login", () => {
  const count = async (organizationId: string) =>
    test.app.get(UnitOfWork).runFor(organizationId, async () => {
      const [row] = await test.app
        .get(UnitOfWork)
        .query<{ count: string }>(
          "select count(*) as count from example.notes where id = $1",
          [noteOfMia],
        );
      return Number(row?.count);
    });

  it("finds a row only in its own organization", async () => {
    expect(await count(mia.organizationId)).toBe(1);
    expect(await count(tom.organizationId)).toBe(0);
  });

  it("can't change or move a row of another organization", async () => {
    const uow = test.app.get(UnitOfWork);
    const changed = await uow.runFor(tom.organizationId, async () =>
      uow.query("update example.notes set title = 'Mine' returning id"),
    );
    expect(changed).toEqual([]);

    const move = uow.runFor(mia.organizationId, async () =>
      uow.query("update example.notes set organization_id = $1", [
        tom.organizationId,
      ]),
    );
    await expect(move).rejects.toThrow(/row-level security/);
  });

  it("gets an error, and not an empty answer, when nobody chose an organization", async () => {
    const uow = test.app.get(UnitOfWork);

    const reading = uow.run(async () =>
      uow.query("select id from example.notes"),
    );

    await expect(reading).rejects.toThrow();
  });

  it("can't create tables, or change the audit log", async () => {
    const uow = test.app.get(UnitOfWork);

    for (const sql of [
      "create table example.mine (id int)",
      "delete from audit_log",
      "update audit_log set action = 'nothing'",
      "alter table example.notes disable row level security",
    ])
      // oxlint-disable-next-line no-await-in-loop -- each needs a transaction of its own
      await expect(uow.run(async () => uow.query(sql))).rejects.toThrow(
        /permission denied|must be owner/,
      );
  });
});

it("answers 404 for a note of another organization", async () => {
  const answer = await tom.get(`/v1/notes/${noteOfMia}`);

  expect(answer.status).toBe(404);
});
