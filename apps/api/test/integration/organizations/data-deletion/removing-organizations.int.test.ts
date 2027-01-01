import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { DeletionRequests } from "@/contexts/organizations/features/data-deletion/application/deletion-requests.js";
import { RemoveOrganizations } from "@/contexts/organizations/features/data-deletion/application/remove-organizations.js";
import { OrganizationDeleted } from "@/contexts/organizations/index.js";
import { removalDateOf } from "@/contexts/organizations/shared/organization-removal.js";
import { startApp, type TestApp } from "../../../support/app.js";
import { asOwner } from "../../../support/databases.js";
import {
  auditOf,
  deletionsOf,
  gone,
  restore,
  stateOf,
  suspended,
} from "../../../support/organizations/deletions.js";
import type { Member } from "../../../support/people.js";

let test: TestApp;
beforeAll(async () => {
  test = await startApp({ receives: false });
});
afterEach(() => vi.restoreAllMocks());
afterAll(async () => {
  await test.app.close();
});

const remove = async (owner: Member) =>
  owner.delete(`/v1/organizations/${owner.organizationId}`).expect(204);
const pass = async (now?: Date) => test.app.get(RemoveOrganizations).run(now);
const toldOf = async ({ organizationId }: Member) =>
  asOwner<{ payload: object }>(
    organizationId,
    "select payload from outbox where subject = $1 and organization_id = $2",
    [OrganizationDeleted.name, organizationId],
  );
const deletedAtOf = async ({ organizationId }: Member) => {
  const [row] = await asOwner<{ deleted_at: Date }>(
    organizationId,
    "select deleted_at from organizations where id = $1",
    [organizationId],
  );
  return row?.deleted_at ?? new Date(Number.NaN);
};
const customerOf = async ({ organizationId }: Member) => {
  const [row] = await asOwner<{ id: string }>(
    organizationId,
    "select customer_id as id from organizations where id = $1",
    [organizationId],
  );
  return row?.id ?? "";
};
const placesOf = async (customerId: string) => {
  const [row] = await asOwner<{ organization_count: number }>(
    customerId,
    "select organization_count from customers where id = $1",
    [customerId],
  );
  return row?.organization_count;
};

describe("an organization that was switched off", () => {
  it("is removed when its time has come, and not before", async () => {
    const mia = await test.people.member("owner");
    const tom = await test.people.member("owner");
    const customer = await customerOf(mia);
    await remove(mia);
    const day = removalDateOf(await deletedAtOf(mia));

    await pass();
    await pass(new Date(day.getTime() - 1));
    expect(await stateOf(mia.organizationId)).toBe("switched off");
    expect(await placesOf(customer)).toBe(1);

    await pass(day);

    expect(await stateOf(mia.organizationId)).toBe("gone");
    expect(await placesOf(customer)).toBe(0);
    expect(await deletionsOf(mia.organizationId)).toHaveLength(1);
    expect(await toldOf(mia)).toHaveLength(1);
    expect(await auditOf(mia.organizationId)).toMatchObject([
      { action: "organization.deleted", actor_type: "USER" },
      {
        action: "organization.removed",
        actor_type: "SYSTEM",
        after: { name: "Acme", slug: `acme-${mia.organizationId}` },
      },
    ]);
    expect(await stateOf(tom.organizationId)).toBe("in use");
    await tom.get("/v1/audit-log-entries").expect(200);
  });

  it("is removed once by two servers", async () => {
    const mia = await test.people.member("owner");
    const customer = await customerOf(mia);
    await remove(mia);
    const day = removalDateOf(await deletedAtOf(mia));

    await Promise.all([pass(day), pass(day)]);
    await pass(day);

    expect(await deletionsOf(mia.organizationId)).toHaveLength(1);
    expect(await toldOf(mia)).toHaveLength(1);
    expect(await placesOf(customer)).toBe(0);
  });

  it("stays whole when its removal fails, stops no other, and goes with the next pass", async () => {
    const mia = await test.people.member("owner");
    const tom = await test.people.member("owner");
    await remove(mia);
    await remove(tom);
    const requests = test.app.get(DeletionRequests);
    const note = requests.note.bind(requests);
    vi.spyOn(requests, "note").mockImplementation(async (id, at) => {
      if (id === mia.organizationId) throw new Error("not now");
      await note(id, at);
    });
    const day = removalDateOf(await deletedAtOf(tom));

    await pass(day);

    expect(await stateOf(mia.organizationId)).toBe("switched off");
    expect(await deletionsOf(mia.organizationId)).toEqual([]);
    expect(await stateOf(tom.organizationId)).toBe("gone");
    vi.restoreAllMocks();
    await pass(day);
    expect(await stateOf(mia.organizationId)).toBe("gone");
  });

  it("waits while it is suspended", async () => {
    const mia = await test.people.member("owner");
    await remove(mia);
    await suspended(test, mia.organizationId);

    await gone(test, mia.organizationId);
    expect(await stateOf(mia.organizationId)).toBe("switched off");

    await asOwner(
      mia.organizationId,
      "update organizations.organization_standings set suspended_at = null, suspended_reason = null where organization_id = $1",
      [mia.organizationId],
    );
    await pass();
    expect(await stateOf(mia.organizationId)).toBe("gone");
  });
});

describe("undoing a deletion", () => {
  const active = "/api/auth/organization/set-active";

  it("gives everything back but the open invitations", async () => {
    const mia = await test.people.member("owner");
    const { organizationId } = mia;
    await remove(mia);

    expect(await restore(test, organizationId)).toContain('Restored "Acme"');

    await mia.post(active, { organizationId }).expect(200);
    await mia.get("/v1/audit-log-entries").expect(200);
    expect(await auditOf(organizationId)).toMatchObject([
      { action: "organization.deleted" },
      { action: "organization.restored", actor_type: "SYSTEM" },
    ]);
    // The day on which it would have gone passes.
    await pass(new Date(Date.now() + 100 * 24 * 60 * 60_000));
    expect(await stateOf(organizationId)).toBe("in use");
  });

  it("doesn't lift a suspension", async () => {
    const mia = await test.people.member("owner");
    const { organizationId } = mia;
    await remove(mia);
    await suspended(test, organizationId);

    await restore(test, organizationId);

    await mia.post(active, { organizationId }).expect(200);
    const answer = await mia.get("/v1/audit-log-entries");
    expect((answer.body as { code: string }).code).toBe(
      "ORGANIZATION_SUSPENDED",
    );
  });

  it("is refused when there is nothing to undo", async () => {
    const mia = await test.people.member("owner");
    const { organizationId } = mia;

    expect(await restore(test, organizationId)).toContain("isn't deleted");
    await remove(mia);
    await gone(test, organizationId);
    expect(await restore(test, organizationId)).toContain(
      "there is no such organization",
    );
    expect(await restore(test, "acme")).toContain("usage:");
  });

  it("is refused when the account of its last owner is gone", async () => {
    const mia = await test.people.member("owner");
    await remove(mia);
    // The database lets the last owner go, because nobody works there any more.
    await asOwner(mia.organizationId, "delete from users where id = $1", [
      mia.id,
    ]);

    expect(await restore(test, mia.organizationId)).toContain(
      "it has no owner any more",
    );
    expect(await stateOf(mia.organizationId)).toBe("switched off");
  });
});
