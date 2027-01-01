import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { startApp, type TestApp } from "../../../support/app.js";
import { entriesAbout, statuses } from "../../../support/operations/console.js";
import { CUSTOMERS } from "../../../support/operations/customers.js";
import {
  BUSINESS,
  PAYMENTS,
  STARTER,
} from "../../../support/operations/plans.js";
import { outcomeOf } from "../../../support/organizations/members.js";
import {
  agree,
  customerOf,
  days,
  LONG_AGO_MS,
} from "../../../support/organizations/subscriptions.js";
import type { Person } from "../../../support/people.js";

interface PaymentAnswer {
  readonly id: string;
  readonly paidFrom: string;
  readonly paidUntil: string;
}

const TODAY = new Date().toISOString().slice(0, 10);
let test: TestApp;
let admin: Person;
let organizationId: string;
let customerId: string;
beforeAll(async () => {
  test = await startApp({ receives: false });
  admin = await test.people.superAdmin();
});
beforeEach(async () => {
  organizationId = await test.people.organization();
  customerId = await customerOf(organizationId);
});
afterAll(async () => test.app.close());

const payment = (more: object = {}) => ({
  customerId,
  months: 1,
  amountMinor: 4900,
  currency: "EUR",
  receivedOn: TODAY,
  ...more,
});
const record = async (more: object = {}) =>
  (await admin.post(PAYMENTS, payment(more)).expect(201)).body as PaymentAnswer;
const cancel = async (id: string) => admin.post(`${PAYMENTS}/${id}/cancel`);
const subscription = async () =>
  (await admin.get(`${CUSTOMERS}/${customerId}/subscription`)).body as {
    paidUntil: string;
  };
const listed = async () =>
  (
    (await admin.get(`${PAYMENTS}?customerId=${customerId}`).expect(200))
      .body as { items: object[] }
  ).items;
/** Whether it is this moment, give or take the time that a test needs. */
const isNow = (time: string) =>
  Math.abs(Date.parse(time) - Date.now()) < 60_000;

describe("a payment", () => {
  it("extends what is paid from its end, also some days late", async () => {
    await agree(organizationId, { endsInMs: days(-10) });
    const { paidUntil: before } = await subscription();

    const paid = await record({ months: 2 });

    expect(paid.paidFrom).toBe(before);
    expect(await subscription()).toMatchObject({
      paidUntil: paid.paidUntil,
      paidBy: "HAND",
      access: "FULL",
    });
  });

  it("begins today for who was read-only", async () => {
    await agree(organizationId, { endsInMs: LONG_AGO_MS });

    expect(isNow((await record()).paidFrom)).toBe(true);
    expect(await subscription()).toMatchObject({ access: "FULL" });
  });

  it("is written down with its money and both dates", async () => {
    const { paidUntil: before } = await subscription();

    const { id, paidUntil } = await record({ note: "Bank transfer" });

    const [entry] = await entriesAbout(id);
    expect(entry).toMatchObject({
      action: "payment.recorded",
      actor_id: admin.id,
      before: { paidUntil: before },
      after: { customerId, amountMinor: 4900, currency: "EUR", paidUntil },
    });
    expect(JSON.stringify(entry)).not.toContain("Bank transfer");
    expect(await listed()).toMatchObject([
      { id, amountMinor: 4900, note: "Bank transfer", receivedOn: TODAY },
    ]);
  });

  it("with the same key is recorded once, also at the same moment", async () => {
    const send = async () =>
      admin
        .post(PAYMENTS, payment())
        .set("Idempotency-Key", key)
        .then((answer) => answer);
    const key = randomUUID();

    const answers = await Promise.all([send(), send(), send()]);

    expect(statuses(answers)).toEqual([201, 201, 201]);
    expect(await listed()).toHaveLength(1);
  });

  it("at the same moment as another one extends by both", async () => {
    await Promise.all([record(), record(), record()]);

    const list = (await listed()) as PaymentAnswer[];
    const starts = new Set(list.map(({ paidFrom }) => paidFrom));
    expect(starts.size).toBe(3);
  });

  it.each([
    [{ amountMinor: 49.5 }],
    [{ amountMinor: -1 }],
    [{ currency: "EURO" }],
    [{ months: 0 }],
    [{ months: 37 }],
    [{ receivedOn: "2026-02-30" }],
    [{ receivedOn: "2999-01-01" }],
  ])("isn't taken with %j", async (more) => {
    expect(outcomeOf(await admin.post(PAYMENTS, payment(more)))).toBe(
      "400 VALIDATION_FAILED",
    );
  });

  it("for a smaller plan has it begin after what is paid already", async () => {
    await record({ planId: STARTER });

    expect(await subscription()).toMatchObject({
      plan: { name: "Enterprise" },
      nextPlan: { id: STARTER },
    });
  });
});

describe("taking a payment back", () => {
  it("makes everything as it was before, and keeps it in the list", async () => {
    await agree(organizationId, { endsInMs: days(3), paidBy: "TRIAL" });
    const before = await subscription();
    const { id } = await record({ planId: BUSINESS });

    const answer = await cancel(id);

    expect(answer.status).toBe(200);
    expect(answer.body).toHaveProperty("cancelledAt");
    expect(await subscription()).toEqual(before);
    expect(await listed()).toHaveLength(1);
    expect((await entriesAbout(id)).at(-1)).toMatchObject({
      action: "payment.cancelled",
      after: { paidUntil: before.paidUntil, paidBy: "TRIAL" },
    });
  });

  it("keeps why with the payment, not in the audit log, and takes no reason that is too long", async () => {
    const { id } = await record();
    const take = async (reason: string) =>
      admin.post(`${PAYMENTS}/${id}/cancel`, { reason });

    expect(outcomeOf(await take("x".repeat(501)))).toBe(
      "400 VALIDATION_FAILED",
    );
    expect(await listed()).not.toMatchObject([
      { cancelledAt: expect.anything() as string },
    ]);
    const answer = await take("  Wrong customer  ");

    expect(answer.body).toMatchObject({ cancelReason: "Wrong customer" });
    expect(await listed()).toMatchObject([{ cancelReason: "Wrong customer" }]);
    const entry = (await entriesAbout(id)).at(-1);
    expect(entry).toMatchObject({
      action: "payment.cancelled",
      after: { hasReason: true },
    });
    expect(JSON.stringify(entry)).not.toContain("Wrong customer");
  });

  it("is only for the newest one, and only once", async () => {
    const [first, second] = [await record(), await record()];

    expect(outcomeOf(await cancel(first.id))).toBe("409 PAYMENT_NOT_NEWEST");
    expect((await cancel(second.id)).status).toBe(200);
    expect(outcomeOf(await cancel(second.id))).toBe("409 PAYMENT_NOT_NEWEST");
    expect((await cancel(first.id)).status).toBe(200);
  });
});
