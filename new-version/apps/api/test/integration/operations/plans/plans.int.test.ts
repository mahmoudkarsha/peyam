import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { startApp, type TestApp } from "../../../support/app.js";
import { entriesAbout, statuses } from "../../../support/operations/console.js";
import {
  CUSTOMERS,
  makeCustomer,
  newCustomer,
} from "../../../support/operations/customers.js";
import {
  BUSINESS,
  ENTERPRISE,
  makePlan,
  newPlan,
  type PlanAnswer,
  PLANS,
  STARTER,
} from "../../../support/operations/plans.js";
import { outcomeOf } from "../../../support/organizations/members.js";
import type { Person } from "../../../support/people.js";

const GIB = 1024 ** 3;

let test: TestApp;
let admin: Person;
beforeAll(async () => {
  test = await startApp({ receives: false });
  admin = await test.people.superAdmin();
});
afterAll(async () => test.app.close());

const all = async () =>
  ((await admin.get(PLANS).expect(200)).body as { items: PlanAnswer[] }).items;
const one = async (id: string) => (await all()).find((plan) => plan.id === id);
const change = async (plan: PlanAnswer, more: object) =>
  admin.patch(`${PLANS}/${plan.id}`, { version: plan.version, ...more });

describe("the plans of a new installation", () => {
  it("are the three that were agreed, without a price", async () => {
    const plans = await all();

    const limits = (members: number | null, storageBytes: number) => ({
      trialDays: 14,
      limits: { members, storageBytes, recording: true },
      isVisible: true,
    });
    expect(plans.find(({ id }) => id === STARTER)).toMatchObject({
      name: "Starter",
      isDefault: true,
      ...limits(10, 10 * GIB),
    });
    expect(plans.find(({ id }) => id === BUSINESS)).toMatchObject(
      limits(50, 100 * GIB),
    );
    const last = plans.find(({ id }) => id === ENTERPRISE);
    expect(last).toMatchObject(limits(null, 1024 * GIB));
    expect(last).not.toHaveProperty("price");
  });
});

describe("a plan", () => {
  it("is made with a price in whole numbers, and every change is written down from what to what", async () => {
    const price = { amountMinor: 1999, currency: "EUR" };
    const plan = await makePlan(admin, { price });

    const answer = await change(plan, {
      price: { amountMinor: 2999, currency: "EUR" },
      limits: { members: 6, storageBytes: null, recording: false },
    });

    expect(answer.body).toMatchObject({
      price: { amountMinor: 2999, currency: "EUR" },
      limits: { members: 6, storageBytes: null, recording: false },
    });
    const entries = await entriesAbout(plan.id);
    expect(entries.map(({ action }) => action)).toEqual([
      "plan.created",
      "plan.updated",
    ]);
    expect(JSON.stringify(entries[1]?.before)).toContain("1999");
    expect(JSON.stringify(entries[1]?.after)).toContain("2999");
    expect(entries[1]).toMatchObject({ actor_id: admin.id, in_console: true });
  });

  it.each([
    [{ price: { amountMinor: 19.99, currency: "EUR" } }],
    [{ price: { amountMinor: -1, currency: "EUR" } }],
    [{ price: { amountMinor: 1, currency: "euro" } }],
    [{ limits: { members: 0, storageBytes: 1, recording: true } }],
    [{ limits: { members: 1, recording: true } }],
  ])("isn't made with %j", async (more) => {
    expect(outcomeOf(await admin.post(PLANS, newPlan(more)))).toBe(
      "400 VALIDATION_FAILED",
    );
  });

  it("has a name of its own, whatever its letters look like", async () => {
    const { name } = await makePlan(admin);

    const again = await admin.post(
      PLANS,
      newPlan({ name: name.toUpperCase() }),
    );

    expect(outcomeOf(again)).toBe("409 PLAN_NAME_TAKEN");
  });

  it("isn't changed by two people at once: the second one sees it first", async () => {
    const plan = await makePlan(admin);

    const answers = await Promise.all([
      change(plan, { trialDays: 1 }),
      change(plan, { trialDays: 2 }),
    ]);

    expect(statuses(answers)).toEqual([200, 409]);
  });
});

describe("taking a plan away", () => {
  it("deletes one that nobody ever had, and keeps one that somebody had", async () => {
    const [unused, used] = [await makePlan(admin), await makePlan(admin)];
    await makeCustomer(admin, newCustomer({ planId: used.id }));

    await admin.delete(`${PLANS}/${unused.id}`).expect(204);

    expect(await one(unused.id)).toBeUndefined();
    expect(outcomeOf(await admin.delete(`${PLANS}/${used.id}`))).toBe(
      "409 PLAN_IN_USE",
    );
    expect(await one(used.id)).toMatchObject({ customerCount: 1 });
  });

  it("retires it: who has it keeps it, nobody new gets it, until it comes back", async () => {
    const plan = await makePlan(admin);
    await makeCustomer(admin, newCustomer({ planId: plan.id }));
    const anotherOne = async () =>
      outcomeOf(await admin.post(CUSTOMERS, newCustomer({ planId: plan.id })));

    await admin.post(`${PLANS}/${plan.id}/retire`).expect(200);

    expect(await one(plan.id)).toMatchObject({
      customerCount: 1,
      retiredAt: expect.any(String) as string,
    });
    expect(await anotherOne()).toBe("409 PLAN_RETIRED");
    await admin.post(`${PLANS}/${plan.id}/unretire`).expect(200);
    expect(await anotherOne()).toBe("201");
  });

  it("is refused for the default plan, until another one is it", async () => {
    const starter = await one(STARTER);
    const plan = await makePlan(admin);
    for (const answer of [
      await admin.delete(`${PLANS}/${STARTER}`),
      await admin.post(`${PLANS}/${STARTER}/retire`),
    ])
      expect(outcomeOf(answer)).toBe("409 PLAN_IS_DEFAULT");

    await change(plan, { isDefault: true });

    const defaults = (await all()).filter(({ isDefault }) => isDefault);
    expect(defaults.map(({ id }) => id)).toEqual([plan.id]);
    expect(starter?.isDefault).toBe(true);
    await change((await one(STARTER)) as PlanAnswer, { isDefault: true });
  });
});
