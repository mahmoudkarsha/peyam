import { Injectable } from "@nestjs/common";
import { SubscriptionEndedError } from "@/shared/authorization/read-only.js";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import type { PlanLimits } from "../domain/limits.js";
import { accessOf } from "../domain/paid-time.js";
import { limitsOf } from "../domain/subscription.js";
import { SubscriptionRepository } from "./ports/subscription.repository.js";

/** What counts for an organization now. */
export interface PlanFacts {
  readonly limits: PlanLimits;
  /** Nothing can be changed or sent any more, because the time is over. */
  readonly isReadOnly: boolean;
}

/** What the plan of an organization allows now. Ask for a limit, and never which plan it is. Nothing is remembered: a change counts at once. */
@Injectable()
export class OrganizationPlan {
  constructor(
    private readonly subscriptions: SubscriptionRepository,
    private readonly uow: UnitOfWork,
  ) {}

  /** Every customer has a subscription. Without one nothing would say what is allowed, so this fails and lets nobody go on. */
  async of(organizationId: string): Promise<PlanFacts> {
    const now = new Date();
    const terms = await this.uow.run(async () =>
      this.subscriptions.termsOf(organizationId, now),
    );
    if (terms === undefined)
      throw new Error(`The customer of ${organizationId} has no subscription`);
    return {
      limits: limitsOf(terms),
      isReadOnly: accessOf(terms, now) === "READ_ONLY",
    };
  }

  /** @throws SubscriptionEndedError For what no guard sees, such as an invitation that somebody from outside accepts. */
  async refuseReadOnly(organizationId: string): Promise<void> {
    if ((await this.of(organizationId)).isReadOnly)
      throw new SubscriptionEndedError();
  }
}
