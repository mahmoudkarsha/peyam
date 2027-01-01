import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { SubscriptionDates } from "@/contexts/organizations/features/subscriptions/application/subscription-dates.js";
import { startApp, type TestApp } from "../../../support/app.js";
import { ask, entriesAbout } from "../../../support/operations/console.js";
import { STARTER } from "../../../support/operations/plans.js";
import {
  agree,
  customerOf,
  days,
} from "../../../support/organizations/subscriptions.js";
import type { Member, Person } from "../../../support/people.js";

let test: TestApp;
let admin: Person;
let owner: Member;
beforeAll(async () => {
  test = await startApp();
  admin = await test.people.superAdmin();
});
beforeEach(async () => {
  owner = await test.people.member("owner");
  // So that their emails are told apart.
  await ask("update customers set name = $2 where id = $1", [
    await customerOf(owner.organizationId),
    owner.organizationId,
  ]);
});
afterAll(async () => test.app.close());

const remind = async (inDays = 0) =>
  test.app.get(SubscriptionDates).remind(new Date(Date.now() + days(inDays)));
const count = (to: string) =>
  test.emails.sent.filter(
    (email) => email.to === to && email.subject.includes(owner.organizationId),
  ).length;
const arrive = async (to: string, expected: number) =>
  vi.waitUntil(() => count(to) >= expected, { timeout: 10_000, interval: 50 });

describe("the reminders before the end", () => {
  it("go to us 30 days before, and to us and the owner 7 days before, each once", async () => {
    await agree(owner.organizationId, { endsInMs: days(40) });
    await remind();
    await remind(11);
    await remind(12);
    await arrive(admin.email, 1);
    expect(count(owner.email)).toBe(0);

    await remind(34);
    await remind(35);

    await arrive(admin.email, 2);
    await arrive(owner.email, 1);
    expect([count(admin.email), count(owner.email)]).toEqual([2, 1]);
  });
});

describe("a smaller plan that waits", () => {
  it("counts from its moment on without any job, which only writes it down", async () => {
    const customerId = await customerOf(owner.organizationId);
    await ask(
      `update organizations.subscriptions set next_plan_id = $2, next_plan_at = now() - interval '1 second'
       where customer_id = $1`,
      [customerId, STARTER],
    );
    const own = async () =>
      (await owner.get("/v1/subscription").expect(200)).body as object;
    expect(await own()).toMatchObject({
      plan: { id: STARTER },
      limits: { members: 10 },
    });

    await test.app.get(SubscriptionDates).beginNextPlans();

    expect(await own()).toMatchObject({ plan: { id: STARTER } });
    expect((await entriesAbout(customerId)).at(-1)).toMatchObject({
      action: "subscription.next-plan-began",
      after: { plan: "Starter" },
    });
  });
});
