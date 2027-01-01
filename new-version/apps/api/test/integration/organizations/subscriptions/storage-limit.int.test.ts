import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { CustomerStorage } from "@/contexts/organizations/index.js";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { startApp, type TestApp } from "../../../support/app.js";
import { ask } from "../../../support/operations/console.js";
import { sisterOrganization } from "../../../support/organizations/members.js";
import { agree } from "../../../support/organizations/subscriptions.js";
import type { Member } from "../../../support/people.js";

const LIMIT = 1000;

let test: TestApp;
let storage: CustomerStorage;
let uow: UnitOfWork;
beforeAll(async () => {
  test = await startApp();
  storage = test.app.get(CustomerStorage);
  uow = test.app.get(UnitOfWork);
});
afterAll(async () => test.app.close());

let owner: Member;
beforeEach(async () => {
  owner = await test.people.member("owner");
  await agree(owner.organizationId, { storageBytes: LIMIT });
});

const note = async (bytes: number, organizationId = owner.organizationId) =>
  uow.runFor(organizationId, async () => storage.note(organizationId, bytes));
const limitFor = async (organizationId = owner.organizationId) =>
  uow.runFor(organizationId, async () => storage.limitFor(organizationId));
const usedIn = async (organizationId: string) => {
  const [row] = await ask<{ bytes: number }>(
    "select used_bytes::int as bytes from organizations.storage_usages where organization_id = $1",
    [organizationId],
  );
  return row?.bytes ?? 0;
};
/** As the area `chat` does it: looks, and writes down in the same transaction. */
const store = async (organizationId: string, bytes: number) =>
  uow.runFor(organizationId, async () => {
    const limit = await storage.limitFor(organizationId);
    const used = await usedNow(organizationId);
    if (limit !== undefined && used + bytes > limit) return false;
    await storage.note(organizationId, used + bytes);
    return true;
  });
const usedNow = async (organizationId: string) => {
  const [row] = await uow.query<{ bytes: number }>(
    "select used_bytes::int as bytes from organizations.storage_usages where organization_id = $1",
    [organizationId],
  );
  return row?.bytes ?? 0;
};
const emailsTo = (to: string) =>
  test.emails.sent.filter((email) => email.to === to).length;
const hasEmails = async (to: string, count: number) =>
  vi.waitUntil(() => emailsTo(to) >= count, { timeout: 10_000, interval: 50 });

describe("the storage of a customer", () => {
  it("is for all of its organizations together", async () => {
    const sister = await sisterOrganization(owner.organizationId, owner.id);
    await note(300);

    expect(await limitFor(sister)).toBe(LIMIT - 300);
    expect(await limitFor()).toBe(LIMIT);
    await agree(owner.organizationId, {});
    expect(await limitFor()).toBe(1024 ** 4);
  });

  it("is never more than the limit when many store at the same moment", async () => {
    const sister = await sisterOrganization(owner.organizationId, owner.id);
    const places = [owner.organizationId, sister];

    const stored = await Promise.all(
      Array.from({ length: 12 }, async (_, at) =>
        store(places[at % 2] ?? "", 150),
      ),
    );

    expect(stored.filter(Boolean)).toHaveLength(6);
    const used = await Promise.all(places.map(usedIn));
    expect(used.reduce((sum, bytes) => sum + bytes, 0)).toBe(900);
  });
});

describe("the emails about it", () => {
  it("come once at 80 % and once at 100 %, and again after there was room", async () => {
    await note(799);
    await note(800);
    await hasEmails(owner.email, 1);
    await note(900);
    await note(1000);
    await hasEmails(owner.email, 2);
    await note(1100);
    await note(100);

    await note(850);

    await hasEmails(owner.email, 3);
    expect(emailsTo(owner.email)).toBe(3);
    const rows = await ask("select 1 from outbox where payload::text like $1", [
      `%${owner.id}%`,
    ]);
    expect(rows.length).toBeLessThanOrEqual(3);
  });

  it("come once when several cross the line at the same moment, and also to us", async () => {
    const admin = await test.people.superAdmin();

    await Promise.all([note(810), note(820), note(830), note(840)]);

    await hasEmails(owner.email, 1);
    await hasEmails(admin.email, 1);
    expect(emailsTo(owner.email)).toBe(1);
    expect(emailsTo(admin.email)).toBe(1);
  });

  it("don't go to members, who see nothing of it either", async () => {
    const member = await test.people.member("member", owner);

    await note(900);

    await hasEmails(owner.email, 1);
    expect(emailsTo(member.email)).toBe(0);
    await member.get("/v1/subscription").expect(403);
  });
});
