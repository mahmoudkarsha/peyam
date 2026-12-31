import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { OrganizationSuspensions } from "@/contexts/organizations/index.js";
import { startApp, type TestApp } from "../../../support/app.js";
import { asOwner } from "../../../support/databases.js";
import { addRows } from "../../../support/organizations/everything.js";
import type { Member } from "../../../support/people.js";
import type { Requests } from "../../../support/requests.js";

const LOGIN = "/api/auth/organization";

let test: TestApp;
beforeAll(async () => {
  test = await startApp();
});
afterAll(async () => {
  await test.app.close();
});

const remove = async (owner: Member) =>
  owner.delete(`/v1/organizations/${owner.organizationId}`).expect(204);
const answerOf = ({ status, body }: { status: number; body: unknown }) => [
  status,
  (body as { code?: string } | null)?.code,
];
const NOT_FOUND = [404, "ORGANIZATION_NOT_FOUND"];

/** The IDs of the organizations that somebody sees: in our own list, and in the one of the login library. */
async function listsOf(person: Requests) {
  const mine = await person.get("/v1/me").expect(200);
  const listed = await person.get(`${LOGIN}/list`).expect(200);
  const { organizations, activeOrganizationId } = mine.body as {
    organizations: { id: string }[];
    activeOrganizationId?: string;
  };
  return {
    mine: organizations.map(({ id }) => id),
    listed: (listed.body as { id: string }[]).map(({ id }) => id),
    active: activeOrganizationId,
  };
}

describe("the members of a deleted organization", () => {
  it("are out at once, and don't see it any more", async () => {
    const mia = await test.people.member("owner");
    const tom = await test.people.member("admin", mia);
    expect((await listsOf(tom)).listed).toContain(mia.organizationId);

    await remove(mia);

    for (const who of [mia, tom]) {
      // oxlint-disable-next-line no-await-in-loop
      expect((await who.get("/v1/audit-log-entries")).status).toBe(403);
      // oxlint-disable-next-line no-await-in-loop
      const { mine, listed, active } = await listsOf(who);
      expect([mine, listed]).toEqual([[], []]);
      expect(active).toBeUndefined();
    }
  });

  it("don't get back in by its ID or its slug", async () => {
    const mia = await test.people.member("owner");
    const { organizationId } = mia;
    const organizationSlug = `acme-${organizationId}`;
    await remove(mia);

    const tries = [
      await mia.post(`${LOGIN}/set-active`, { organizationId }),
      await mia.post(`${LOGIN}/set-active`, { organizationSlug }),
    ];
    // It isn't the active one any more, and nothing else can be reached.
    const others = [
      await mia.delete(`/v1/organizations/${organizationId}`),
      await mia.get("/v1/audit-log-entries"),
    ];

    expect(tries.map(answerOf)).toEqual(tries.map(() => NOT_FOUND));
    expect(others.map(answerOf)).toEqual(
      others.map(() => [403, "NO_ORGANIZATION"]),
    );
    expect((await listsOf(mia)).active).toBeUndefined();
  });

  it("go on in their other organizations", async () => {
    const mia = await test.people.member("owner");
    const other = await test.people.organization();
    const tom = await test.people.member("owner");
    await remove(mia);

    const there = await test.people.join(mia, other, "owner");

    await there.get("/v1/audit-log-entries").expect(200);
    const { mine, listed, active } = await listsOf(there);
    expect(mine).toContain(other);
    expect(listed.toSorted()).toEqual(mine.toSorted());
    expect(mine).not.toContain(mia.organizationId);
    expect(active).toBe(other);
    await tom.get("/v1/audit-log-entries").expect(200);
  });

  it("can't be joined by somebody who was invited", async () => {
    const mia = await test.people.member("owner");
    await addRows(mia.organizationId, [
      [
        "public.invitations",
        {
          inviterId: mia.id,
          email: "invited@example.test",
          role: "member",
          status: "pending",
          expiresAt: new Date(Date.now() + 60_000).toISOString(),
        },
      ],
    ]);

    await remove(mia);

    expect(
      await asOwner(
        mia.organizationId,
        "select status from invitations where organization_id = $1",
        [mia.organizationId],
      ),
    ).toEqual([{ status: "canceled" }]);
  });
});

describe("what we see of a deleted organization", () => {
  it("is that nobody can use it, why, and when its data goes", async () => {
    const mia = await test.people.member("owner");

    await remove(mia);

    const { suspendedReason, suspendedAt } = await test.app
      .get(OrganizationSuspensions)
      .get(mia.organizationId);
    expect(suspendedAt).toBeDefined();
    expect(suspendedReason).toMatch(
      /^An owner deleted it\. Its data is removed on \d{4}-\d\d-\d\d\.$/,
    );
  });
});
