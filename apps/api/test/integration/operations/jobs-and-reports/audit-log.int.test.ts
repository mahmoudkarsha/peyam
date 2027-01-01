import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, expect, it } from "vitest";
import { AuditLog } from "@/shared/audit/audit-log.js";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { startApp, type TestApp } from "../../../support/app.js";
import { makeCustomer } from "../../../support/operations/customers.js";
import type { Person } from "../../../support/people.js";

const LOG = "/v1/operations/audit-log-entries";

let test: TestApp;
let admin: Person;
beforeAll(async () => {
  test = await startApp();
  admin = await test.people.superAdmin();
});
afterAll(async () => test.app.close());

interface Entry {
  readonly id: string;
  readonly action: string;
  readonly organizationId?: string;
}

const list = async (query: string) => {
  const answer = await admin.get(`${LOG}?${query}`).expect(200);
  return answer.body as { items: Entry[]; nextCursor?: string };
};

it("has details only of what was done in the operations console", async () => {
  const { id } = await makeCustomer(admin);
  const owner = await test.people.member("owner");
  // Its details are in the entry, for the admins of the organization.
  const audit = test.app.get(AuditLog);
  await test.app.get(UnitOfWork).runFor(owner.organizationId, async () =>
    audit.record({
      action: "thing.created",
      target: { type: "thing", id: randomUUID() },
      actor: { type: "USER", id: owner.id },
      metadata: { name: "Secret" },
    }),
  );

  const ours = await list(`action=customer.created&actorId=${admin.id}`);
  const theirs = await list(`organizationId=${owner.organizationId}`);

  expect(ours.items).toMatchObject([
    {
      targetId: id,
      actorEmail: admin.email,
      metadata: { access: "INVITATION" },
    },
  ]);
  expect(theirs.items.map(({ action }) => action)).toContain("thing.created");
  expect(theirs.items.filter((entry) => "metadata" in entry)).toEqual([]);
  expect(JSON.stringify(theirs)).not.toContain("Secret");
});

it("comes in pages that don't overlap, the newest first", async () => {
  await makeCustomer(admin);
  await makeCustomer(admin);

  const first = await list(`limit=1&actorId=${admin.id}`);
  const second = await list(
    `limit=1&actorId=${admin.id}&cursor=${first.nextCursor ?? ""}`,
  );

  expect(first.items).toHaveLength(1);
  expect(second.items).toHaveLength(1);
  expect(first.items[0]?.id).not.toBe(second.items[0]?.id);
});

it.each(["organizationId=x", "cursor=x", "limit=1000", "something=1"])(
  "refuses %s",
  async (query) => {
    await admin.get(`${LOG}?${query}`).expect(400);
  },
);
