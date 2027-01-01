import { Injectable } from "@nestjs/common";
import { type AuditActor, AuditLog } from "@/shared/audit/audit-log.js";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { mapPage, type Page } from "@/shared/http/page.js";
import type { ExtraLimits } from "../domain/limits.js";
import { trialEnd } from "../domain/paid-time.js";
import { PlanNotFoundError, PlanRetiredError } from "../domain/plan.errors.js";
import { lineBefore } from "../domain/reminders.js";
import {
  changedTerms,
  differenceOf,
  type Terms,
  type WantedPlan,
} from "../domain/subscription.js";
import { PaymentRepository } from "./ports/payment.repository.js";
import { PlanRepository } from "./ports/plan.repository.js";
import {
  type SubscriptionQuery,
  SubscriptionRepository,
} from "./ports/subscription.repository.js";
import { SubscriptionKeeper } from "./subscription-keeper.js";
import { type SubscriptionView, viewOf } from "./subscription-view.js";

/** What a new customer begins with. */
export interface Beginning {
  /** Missing: the default plan. */
  readonly planId?: string | undefined;
  /** When it was paid already. Missing: the trial of the plan. */
  readonly paidUntil?: Date | undefined;
  /** For a command, where no request says who it is. */
  readonly actor?: AuditActor;
}

/** What a super admin changes about one customer. What is missing stays. */
export interface SubscriptionChanges {
  readonly planId?: string | undefined;
  readonly paidUntil?: Date | undefined;
  readonly isCancelled?: boolean | undefined;
  /** Takes the place of all extra limits. */
  readonly extraLimits?: ExtraLimits | undefined;
  readonly note?: string | undefined;
}

/**
 * What each customer has. One subscription for all organizations of a customer together. Who may call it is for the area `operations` to
 * check. Each change is written to the audit log with the caller of the request.
 */
@Injectable()
export class Subscriptions {
  // oxlint-disable-next-line max-params -- Nest gives each by itself
  constructor(
    private readonly subscriptions: SubscriptionRepository,
    private readonly keeper: SubscriptionKeeper,
    private readonly plans: PlanRepository,
    private readonly payments: PaymentRepository,
    private readonly audit: AuditLog,
    private readonly uow: UnitOfWork,
  ) {}

  /** @throws CustomerNotFoundError */
  async get(customerId: string): Promise<SubscriptionView> {
    const now = new Date();
    return viewOf(await this.keeper.get(customerId, now), now);
  }

  /** Those that end first come first. */
  async list(query: SubscriptionQuery): Promise<Page<SubscriptionView>> {
    const now = new Date();
    const page = await this.uow.run(async () =>
      this.subscriptions.list(query, now),
    );
    return mapPage(page, (record) => viewOf(record, now));
  }

  /**
   * For a customer that is made now, in the same transaction: there is none without it.
   *
   * @throws PlanNotFoundError, PlanRetiredError
   */
  async begin(
    customerId: string,
    { planId, paidUntil, actor }: Beginning = {},
  ): Promise<void> {
    await this.uow.run(async () => {
      const now = new Date();
      const plan =
        planId === undefined
          ? await this.plans.default()
          : await this.plans.find(planId);
      if (plan === undefined) throw new PlanNotFoundError();
      if (plan.retiredAt !== undefined) throw new PlanRetiredError();
      const terms: Terms = {
        plan: { id: plan.id, name: plan.name, limits: plan.limits },
        paidBy: paidUntil === undefined ? "TRIAL" : "HAND",
        endsAt: paidUntil ?? trialEnd(now, plan.trialDays),
        isCancelled: false,
        extraLimits: {},
      };
      await this.plans.noteUse(plan.id);
      await this.subscriptions.add(customerId, terms, {
        remindedDays: lineBefore(terms.endsAt, now),
        storageWarned: "NORMAL",
      });
      await this.audit.record({
        action: "subscription.created",
        target: { type: "customer", id: customerId },
        ...(actor === undefined ? {} : { actor }),
        metadata: {
          planId: plan.id,
          plan: plan.name,
          paidBy: terms.paidBy,
          paidUntil: terms.endsAt.toISOString(),
        },
      });
    });
  }

  /**
   * @throws CustomerNotFoundError, CustomerDeletedError, PlanNotFoundError, PlanRetiredError
   * @throws CustomerAbovePlanError when they use more than the smaller plan allows.
   */
  async change(
    customerId: string,
    { planId, ...changes }: SubscriptionChanges,
  ): Promise<SubscriptionView> {
    return this.uow.run(async () => {
      const now = new Date();
      const before = await this.keeper.hold(customerId, now);
      const plan = planId === undefined ? undefined : await this.plan(planId);
      const after = changedTerms(
        before,
        { ...changes, plan },
        { usage: before.usage, now },
      );
      const difference = differenceOf(before, after);
      if (Object.keys(difference.after).length === 0)
        return viewOf(before, now);
      await this.keeper.store(before, after, now);
      await this.audit.record({
        action: "subscription.updated",
        target: { type: "customer", id: customerId },
        before: difference.before,
        metadata: difference.after,
      });
      return viewOf(await this.keeper.get(customerId, now), now);
    });
  }

  /** Of a customer that is erased now. Its payments stay, with its name and without anything about people. */
  async erase(customerId: string): Promise<void> {
    await this.uow.run(async () => {
      await this.payments.forgetPeople(customerId);
      await this.subscriptions.remove(customerId);
    });
  }

  private async plan(id: string): Promise<WantedPlan> {
    const plan = await this.plans.find(id);
    if (plan === undefined) throw new PlanNotFoundError();
    return plan;
  }
}
