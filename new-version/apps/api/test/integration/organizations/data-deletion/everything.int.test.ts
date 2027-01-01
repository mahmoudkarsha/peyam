import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { FileStorage } from "@/shared/file-storage/file-storage.js";
import { startApp, type TestApp } from "../../../support/app.js";
import { FakeStorage } from "../../../support/calls/fake-media-server.js";
import { asOwner } from "../../../support/databases.js";
import {
  deletedAgo,
  deletionsOf,
  gone,
  purge,
} from "../../../support/organizations/deletions.js";
import {
  everythingOfOrganization,
  leftOf,
} from "../../../support/organizations/everything.js";

/** What stays after a deletion. Whoever adds a table here says why. */
const KEPT: Readonly<Record<string, string>> = {
  "public.audit_log": "who deleted what has to stay known",
  "organizations.deletions": "the note about the deletion itself: only IDs",
  "public.outbox": "messages, deleted after some days by delete-old-messages",
};
/** Rows that are there with every organization. */
const MADE_ANYWAY = ["public.members"];

let test: TestApp;
beforeAll(async () => {
  // Without a worker, so without the listeners of the event: the owners must find everything by themselves.
  test = await startApp({
    receives: false,
    // A recording only goes when its file is gone, and tests have no storage.
    fakes: [{ of: FileStorage, value: new FakeStorage() }],
  });
});
afterAll(async () => {
  await test.app.close();
});

/** Every table with something of an organization. */
async function tablesOfOrganizations(): Promise<string[]> {
  const rows = await asOwner<{ name: string }>(
    randomUUID(),
    `select distinct n.nspname || '.' || c.relname as name
     from pg_class c join pg_namespace n on n.oid = c.relnamespace join pg_attribute a on a.attrelid = c.oid
     where c.relkind in ('r', 'p') and not a.attisdropped and a.attname = 'organization_id'
       and n.nspname not in ('pg_catalog', 'information_schema', 'example')`,
  );
  return rows.map(({ name }) => name).toSorted();
}

describe("every table with something of an organization", () => {
  it("is emptied after a deletion, or is kept for a reason", async () => {
    const mia = await test.people.member("owner");
    const { rows } = await everythingOfOrganization(mia.organizationId, mia.id);

    const known = [...rows.keys(), ...MADE_ANYWAY, ...Object.keys(KEPT)];

    expect(known.toSorted()).toEqual(await tablesOfOrganizations());
  });
});

describe("a deleted organization", () => {
  it("leaves nothing behind, and touches nobody else", async () => {
    const mia = await test.people.member("owner");
    const tom = await test.people.member("owner");
    const own = await everythingOfOrganization(mia.organizationId, mia.id);
    const others = await everythingOfOrganization(tom.organizationId, tom.id);
    await mia.delete(`/v1/organizations/${mia.organizationId}`).expect(204);
    await gone(test, mia.organizationId);
    await deletedAgo(mia.organizationId, 20);

    await purge(test);

    const nothing = [...own.rows.keys()].map((table) => [table, 0]);
    expect(await leftOf(own)).toEqual(Object.fromEntries(nothing));
    expect(await leftOf(others)).toEqual(Object.fromEntries(others.rows));
    const [row] = await deletionsOf(mia.organizationId);
    expect(row?.completed_at).not.toBeNull();
    await tom.get("/v1/audit-log-entries").expect(200);
  });
});
