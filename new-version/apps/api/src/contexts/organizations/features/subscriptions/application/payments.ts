import { randomUUIDv7 } from "node:crypto";
import { Injectable } from "@nestjs/common";
import { AuditLog } from "@/shared/audit/audit-log.js";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { ValidationFailedError } from "@/shared/errors/shared-errors.js";
import type { Page } from "@/shared/http/page.js";
import { paidPeriod } from "../domain/paid-time.js";
import {
  PaymentNotFoundError,
  PaymentNotNewestError,
} from "../domain/payment.errors.js";
import { PlanNotFoundError } from "../domain/plan.errors.js";
import {
  type SubscribedPlan,
  type Terms,
  withPlan,
} from "../domain/subscription.js";
import {
  type PaymentQuery,
  type PaymentRecord,
  PaymentRepository,
  type TermsBefore,
} from "./ports/payment.repository.js";
import { PlanRepository } from "./ports/plan.repository.js";
import type { SubscriptionRecord } from "./ports/subscription.repository.js";
import { SubscriptionKeeper } from "./subscription-keeper.js";

/** Somewhere it is already tomorrow: 14 hours before UTC, at most. */
const EARLIEST_DAY_MS = 14 * 60 * 60_000;

/** What a super admin writes down about money that arrived. */
export interface PaymentValues {
  readonly customerId: string;
  /** The plan that was paid for. Missing: the present one. */
  readonly planId?: string | undefined;
  readonly months: number;
  readonly amountMinor: number;
  readonly currency: string;
  /** A day, such as `2027-01-31`. */
  readonly receivedOn: string;
  readonly note?: string | undefined;
}

/** Payments that somebody records by hand. Who may call it is for the area `operations` to check. */
@Injectable()
export class Payments {
  // oxlint-disable-next-line max-params -- Nest gives each by itself
  constructor(
    private readonly payments: PaymentRepository,
    private readonly keeper: SubscriptionKeeper,
    private readonly plans: PlanRepository,
    private readonly audit: AuditLog,
    private readonly uow: UnitOfWork,
  ) {}

  /** The newest first. */
  async list(query: PaymentQuery): Promise<Page<PaymentRecord>> {
    return this.uow.run(async () => this.payments.list(query));
  }

  /**
   * Extends the paid time. The same key records nothing twice.
   *
   * @throws ValidationFailedError when the money arrived in the future.
   * @throws CustomerNotFoundError, CustomerDeletedError, PlanNotFoundError, PlanRetiredError, CustomerAbovePlanError
   */
  async record(
    recordedBy: string,
    values: PaymentValues,
    idempotencyKey?: string,
  ): Promise<PaymentRecord> {
    const now = new Date();
    refuseFuture(values.receivedOn, now);
    return this.uow.run(async () => {
      const made = await this.madeWith(idempotencyKey);
      if (made !== undefined) return this.get(made);
      const before = await this.keeper.hold(values.customerId, now);
      const { from, until } = paidPeriod(before, values.months, now);
      const { terms, plan } = await this.paidFor(before, values.planId, {
        now,
        from,
      });
      const after: Terms = {
        ...terms,
        paidBy: "HAND",
        endsAt: until,
        isCancelled: false,
      };
      const id = randomUUIDv7();
      await this.payments.add({
        id,
        customer: before.customer,
        plan: { id: plan.id, name: plan.name },
        months: values.months,
        amountMinor: values.amountMinor,
        currency: values.currency,
        receivedOn: values.receivedOn,
        paidFrom: from,
        paidUntil: until,
        note: values.note || undefined,
        recordedBy,
        before: beforeOf(before),
        idempotencyKey,
      });
      await this.keeper.store(before, after, now);
      await this.tell("payment.recorded", id, { before, after, values });
      return this.get(id);
    });
  }

  /**
   * Takes back the newest payment of a customer: everything is as it was before it. The payment stays in the list.
   *
   * @throws PaymentNotFoundError, PaymentNotNewestError, CustomerDeletedError
   */
  async cancel(id: string, reason?: string): Promise<PaymentRecord> {
    const now = new Date();
    return this.uow.run(async () => {
      const payment = await this.get(id);
      const current = await this.keeper.hold(payment.customer.id, now);
      const newest = await this.payments.newestOf(payment.customer.id);
      if (newest?.id !== id) throw new PaymentNotNewestError();
      const after = await this.takenBack(current, payment, newest.before);
      const why = reason?.trim() || undefined;
      await this.payments.cancel(id, now, why);
      await this.keeper.store(current, after, now);
      await this.tell("payment.cancelled", id, {
        before: current,
        after,
        values: { ...payment, customerId: payment.customer.id },
        hasReason: why !== undefined,
      });
      return this.get(id);
    });
  }

  /** The terms with the plan that was paid for, by the same rules as a change of the plan. */
  private async paidFor(
    before: SubscriptionRecord,
    planId: string | undefined,
    { now, from }: { now: Date; from: Date },
  ): Promise<{ terms: Terms; plan: SubscribedPlan }> {
    const wanted = await this.plans.find(planId ?? before.plan.id);
    if (wanted === undefined) throw new PlanNotFoundError();
    const how = { usage: before.usage, now, from };
    return { terms: withPlan(before, wanted, how), plan: wanted };
  }

  /** The plan goes back too, unless somebody has chosen another one since. */
  private async takenBack(
    current: Terms,
    payment: PaymentRecord,
    before: TermsBefore,
  ): Promise<Terms> {
    const time = {
      paidBy: before.paidBy,
      endsAt: new Date(before.endsAt),
      isCancelled: before.isCancelled,
    };
    const chosen = current.nextPlan?.plan ?? current.plan;
    if (chosen.id !== payment.plan.id) return { ...current, ...time };
    const plan = await this.plans.find(before.planId);
    const next =
      before.nextPlanId === undefined
        ? undefined
        : await this.plans.find(before.nextPlanId);
    return {
      ...current,
      ...time,
      plan: plan ?? current.plan,
      nextPlan:
        next === undefined || before.nextPlanAt === undefined
          ? undefined
          : { plan: next, at: new Date(before.nextPlanAt) },
    };
  }

  private async madeWith(key: string | undefined): Promise<string | undefined> {
    if (key === undefined) return undefined;
    await this.payments.lockKey(key);
    return this.payments.madeWith(key);
  }

  private async get(id: string): Promise<PaymentRecord> {
    const payment = await this.payments.find(id);
    if (payment === undefined) throw new PaymentNotFoundError();
    return payment;
  }

  private async tell(
    action: "payment.recorded" | "payment.cancelled",
    id: string,
    what: {
      before: Terms;
      after: Terms;
      values: Omit<PaymentValues, "planId" | "note">;
      hasReason?: boolean;
    },
  ): Promise<void> {
    const { before, after, values, hasReason } = what;
    await this.audit.record({
      action,
      target: { type: "payment", id },
      before: timeOf(before),
      metadata: {
        customerId: values.customerId,
        months: values.months,
        amountMinor: values.amountMinor,
        currency: values.currency,
        receivedOn: values.receivedOn,
        ...timeOf(after),
        ...(hasReason === undefined ? {} : { hasReason }),
      },
    });
  }
}

function refuseFuture(receivedOn: string, now: Date): void {
  const today = new Date(now.getTime() + EARLIEST_DAY_MS)
    .toISOString()
    .slice(0, 10);
  if (receivedOn > today)
    throw new ValidationFailedError([
      { field: "receivedOn", code: "TOO_LARGE" },
    ]);
}

function beforeOf(terms: Terms): TermsBefore {
  const { plan, nextPlan, paidBy, endsAt, isCancelled } = terms;
  return {
    planId: plan.id,
    nextPlanId: nextPlan?.plan.id,
    nextPlanAt: nextPlan?.at.toISOString(),
    paidBy,
    endsAt: endsAt.toISOString(),
    isCancelled,
  };
}

function timeOf(terms: Terms) {
  return {
    plan: terms.plan.name,
    nextPlan: terms.nextPlan?.plan.name ?? null,
    paidBy: terms.paidBy,
    paidUntil: terms.endsAt.toISOString(),
    isCancelled: terms.isCancelled,
  };
}
