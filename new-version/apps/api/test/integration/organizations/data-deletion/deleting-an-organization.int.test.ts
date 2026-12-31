import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { DeleteOrganization } from "@/contexts/organizations/features/data-deletion/application/delete-organization.js";
import { OrganizationSuspended } from "@/contexts/organizations/index.js";
import type { MemberCaller } from "@/shared/authentication/caller.js";
import { EventPublisher } from "@/shared/events/event-publisher.js";
import { startApp, type TestApp } from "../../../support/app.js";
import { asOwner } from "../../../support/databases.js";
import {
  auditOf,
  deletionsOf,
  stateOf,
  suspended,
} from "../../../support/organizations/deletions.js";
import type { Member } from "../../../support/people.js";
import { WEB } from "../../../support/requests.js";

let test: TestApp;
beforeAll(async () => {
  test = await startApp({ receives: false });
});
afterAll(async () => {
  await test.app.close();
});

const pathOf = ({ organizationId }: Member) =>
  `/v1/organizations/${organizationId}`;
const codeOf = ({ status, body }: { status: number; body: unknown }) => [
  status,
  (body as { code?: string }).code,
];
const rowsOf = async (organizationId: string, table: string) =>
  (
    await asOwner(
      organizationId,
      `select 1 from ${table} where organization_id = $1`,
      [organizationId],
    )
  ).length;
const customerOf = async (organizationId: string) => {
  const [row] = await asOwner<{ id: string; organization_count: number }>(
    organizationId,
    `select c.id, c.organization_count from customers c join organizations o on o.customer_id = c.id where o.id = $1`,
    [organizationId],
  );
  return row;
};

describe("deleting an organization", () => {
  it("switches it off, and keeps every row and the customer's place", async () => {
    const mia = await test.people.member("owner");
    await test.people.member("admin", mia);
    const before = await customerOf(mia.organizationId);

    const answer = await mia.delete(pathOf(mia)).expect(204);

    expect(answer.body).toEqual({});
    expect(await stateOf(mia.organizationId)).toBe("switched off");
    expect(await rowsOf(mia.organizationId, "members")).toBe(2);
    expect(await deletionsOf(mia.organizationId)).toEqual([]);
    expect(await customerOf(mia.organizationId)).toEqual(before);
  });

  it("tells reliably that its work has to end, and writes one entry in the audit log", async () => {
    const mia = await test.people.member("owner");

    await mia.delete(pathOf(mia)).expect(204);

    const told = await asOwner<{ subject: string }>(
      mia.organizationId,
      "select subject from outbox where organization_id = $1",
      [mia.organizationId],
    );
    expect(told).toEqual([{ subject: OrganizationSuspended.name }]);
    expect(await auditOf(mia.organizationId)).toEqual([
      {
        action: "organization.deleted",
        actor_type: "USER",
        actor_id: mia.id,
        after: { name: "Acme", slug: `acme-${mia.organizationId}` },
      },
    ]);
  });

  it("changes nothing when a part of it fails", async () => {
    const mia = await test.people.member("owner");
    const failing = vi
      .spyOn(test.app.get(EventPublisher), "publishReliably")
      .mockRejectedValueOnce(new Error("not now"));

    await mia.delete(pathOf(mia)).expect(500);
    failing.mockRestore();

    expect(await stateOf(mia.organizationId)).toBe("in use");
    await mia.get("/v1/audit-log-entries").expect(200);
  });
});

describe("who may do it", () => {
  it("is only an owner", async () => {
    const mia = await test.people.member("owner");
    const others = await Promise.all(
      (["admin", "member"] as const).map(async (role) =>
        test.people.member(role, mia),
      ),
    );
    for (const who of others)
      // oxlint-disable-next-line no-await-in-loop
      expect((await who.delete(pathOf(mia))).status).toBe(403);
    await test.stranger({ Origin: WEB }).delete(pathOf(mia)).expect(401);
    expect(await stateOf(mia.organizationId)).toBe("in use");
  });

  it("only knows the active organization", async () => {
    const mia = await test.people.member("owner");
    const tom = await test.people.member("owner");
    for (const id of [tom.organizationId, randomUUID()])
      expect(
        // oxlint-disable-next-line no-await-in-loop
        codeOf(await mia.delete(`/v1/organizations/${id}`)),
      ).toEqual([404, "ORGANIZATION_NOT_FOUND"]);
    // Also one where she is an owner too, as long as she works in another.
    const second = await test.people.organization();
    const there = await test.people.join(mia, second, "owner");
    expect(codeOf(await there.delete(pathOf(mia)))[0]).toBe(404);
    expect(await stateOf(tom.organizationId)).toBe("in use");
    expect(await stateOf(mia.organizationId)).toBe("in use");
  });

  it("is nobody while it is suspended", async () => {
    const mia = await test.people.member("owner");
    await suspended(test, mia.organizationId);

    expect(codeOf(await mia.delete(pathOf(mia)))).toEqual([
      403,
      "ORGANIZATION_SUSPENDED",
    ]);
    // Also when the guard still remembers that it wasn't.
    const caller: MemberCaller = {
      id: mia.id,
      emailVerified: true,
      organizationId: mia.organizationId,
      permissions: ["organization:delete"],
    };
    await expect(
      test.app.get(DeleteOrganization).run(caller, mia.organizationId),
    ).rejects.toMatchObject({ code: "ORGANIZATION_SUSPENDED" });
    expect(await stateOf(mia.organizationId)).toBe("in use");
  });

  it("does it once when it is asked twice at the same moment", async () => {
    const mia = await test.people.member("owner");

    const answers = await Promise.all([
      mia.delete(pathOf(mia)),
      mia.delete(pathOf(mia)),
    ]);

    expect(answers.filter(({ status }) => status === 204)).toHaveLength(1);
    expect(await auditOf(mia.organizationId)).toHaveLength(1);
  });
});
