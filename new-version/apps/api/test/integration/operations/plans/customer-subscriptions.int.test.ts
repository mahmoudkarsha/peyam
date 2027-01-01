import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { startApp, type TestApp } from "../../../support/app.js";
import { entriesAbout } from "../../../support/operations/console.js";
import {
  CUSTOMERS,
  makeCustomer,
  newCustomer,
} from "../../../support/operations/customers.js";
import {
  BUSINESS,
  makePlan,
  STARTER,
  SUBSCRIPTIONS,
} from "../../../support/operations/plans.js";
import { outcomeOf } from "../../../support/organizations/members.js";
import {
  agree,
  customerOf,
  days,
  LONG_AGO_MS,
} from "../../../support/organizations/subscriptions.js";
import type { Person } from "../../../support/people.js";

const inDays = (count: number) =>
  new Date(Date.now() + days(count)).toISOString();

interface SubscriptionAnswer {
  readonly access: string;
  readonly paidUntil: string;
}

let test: TestApp;
let admin: Person;
let organizationId: string;
let customerId: string;
beforeAll(async () => {
  test = await startApp({ receives: false });
  admin = await test.people.superAdmin();
});
beforeEach(async () => {
  ({ organizationId } = await test.people.member("owner"));
  customerId = await customerOf(organizationId);
});
afterAll(async () => test.app.close());

const addressOf = (id: string) => `${CUSTOMERS}/${id}/subscription`;
const read = async (id = customerId) =>
  (await admin.get(addressOf(id)).expect(200)).body as SubscriptionAnswer;
const change = async (body: object) => admin.patch(addressOf(customerId), body);

describe("a new customer", () => {
  it("begins with the trial of the default plan", async () => {
    const { id } = await makeCustomer(admin);

    const subscription = await read(id);

    expect(subscription).toMatchObject({
      customer: { id, name: "Acme" },
      plan: { id: STARTER },
      paidBy: "TRIAL",
      access: "FULL",
      isCancelled: false,
      extraLimits: {},
      usage: { members: 1, storageBytes: 0, storageLevel: "NORMAL" },
    });
    const left = Date.parse(subscription.paidUntil) - Date.now();
    expect(left).toBeGreaterThan(days(14) - 60_000);
    expect(left).toBeLessThanOrEqual(days(14));
  });

  it("begins with another plan and a day until which it is paid", async () => {
    const paidUntil = inDays(100);
    const body = newCustomer({ planId: BUSINESS, paidUntil });

    const { id } = await makeCustomer(admin, body);

    expect(await read(id)).toMatchObject({
      plan: { id: BUSINESS },
      paidBy: "HAND",
      paidUntil,
    });
  });
});

describe("what a customer may do", () => {
  it.each([
    [{ endsInMs: days(1) }, "FULL"],
    [{ endsInMs: -1000 }, "REMINDER"],
    [{ endsInMs: days(-14) + 60_000 }, "REMINDER"],
    [{ endsInMs: days(-14) - 1000 }, "READ_ONLY"],
    [{ endsInMs: -1000, paidBy: "TRIAL" as const }, "READ_ONLY"],
  ])("with %j is %s", async (terms, access) => {
    await agree(organizationId, terms);

    expect((await read()).access).toBe(access);
  });
});

describe("changing what a customer has", () => {
  it("is written down from what to what, without the text of the note", async () => {
    const [paidUntil, note] = [inDays(500), "Asked by phone"];

    const answer = await change({
      paidUntil,
      note,
      extraLimits: { members: 77 },
    });

    expect(answer.body).toMatchObject({
      paidUntil,
      note,
      limits: { members: 77 },
      extraLimits: { members: 77 },
    });
    const entry = (await entriesAbout(customerId)).at(-1);
    expect(entry).toMatchObject({
      action: "subscription.updated",
      actor_id: admin.id,
      in_console: true,
      before: { extraMembers: "AS_PLAN" },
      after: { paidUntil, extraMembers: 77, noteChanged: true },
    });
    expect(entry?.before).toHaveProperty("paidUntil");
    expect(JSON.stringify(entry)).not.toContain(note);
  });

  it("has a smaller plan wait for the end, and a larger one count at once", async () => {
    await agree(organizationId, { endsInMs: days(50) });
    const smaller = await change({ planId: STARTER });
    expect(smaller.body).toMatchObject({
      plan: { name: "Enterprise" },
      nextPlan: { id: STARTER },
      limits: { members: null },
    });
    const large = { members: null, storageBytes: null, recording: true };

    const larger = await change({
      planId: (await makePlan(admin, { limits: large })).id,
    });

    expect(larger.body).toMatchObject({ limits: large });
    expect(larger.body).not.toHaveProperty("nextPlan");
  });

  it("refuses a plan that is too small for what they use", async () => {
    const limits = { members: 1, storageBytes: null, recording: true };
    const { id: planId } = await makePlan(admin, { limits });
    await test.people.join(
      await test.people.person(),
      organizationId,
      "member",
    );

    const answer = await change({ planId });

    expect(outcomeOf(answer)).toBe("409 CUSTOMER_ABOVE_PLAN");
    expect(answer.body).toMatchObject({
      planLimit: { name: "MEMBERS", value: 1 },
    });
  });

  it("cancels: paid until the end, and read-only right after it", async () => {
    const answer = await change({ isCancelled: true });

    const { paidUntil } = answer.body as SubscriptionAnswer;
    expect(answer.body).toMatchObject({
      isCancelled: true,
      access: "FULL",
      readOnlyFrom: paidUntil,
    });
    await agree(organizationId, { endsInMs: -1000 });
    expect((await read()).access).toBe("READ_ONLY");
  });
});

describe("the list of what customers have", () => {
  const idsWith = async (filter: string) => {
    const answer = await admin
      .get(`${SUBSCRIPTIONS}?filter=${filter}&limit=100`)
      .expect(200);
    const { items } = answer.body as { items: { customer: { id: string } }[] };
    return items.map(({ customer }) => customer.id);
  };

  it("finds those whose time ends soon, and those that are late", async () => {
    await agree(organizationId, { endsInMs: days(29) });
    expect(await idsWith("ENDS_SOON")).toContain(customerId);
    expect(await idsWith("LATE")).not.toContain(customerId);

    await agree(organizationId, { endsInMs: LONG_AGO_MS });

    expect(await idsWith("LATE")).toContain(customerId);
    expect(await idsWith("ENDS_SOON")).not.toContain(customerId);
  });

  it("is for super admins, and not for the owner of a customer", async () => {
    const owner = await test.people.member("owner");

    for (const address of [SUBSCRIPTIONS, addressOf(customerId)])
      expect(outcomeOf(await owner.get(address))).toBe("403 FORBIDDEN");
  });
});
