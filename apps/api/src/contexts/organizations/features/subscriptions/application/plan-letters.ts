import { Injectable } from "@nestjs/common";
import { PlanMail } from "./ports/plan-mail.js";
import { SubscriptionRepository } from "./ports/subscription.repository.js";

/** Emails about a plan, for other features. Inside the transaction of the change. */
@Injectable()
export class PlanLetters {
  constructor(
    private readonly subscriptions: SubscriptionRepository,
    private readonly mail: PlanMail,
  ) {}

  /** To the owners: recording went off in their organization, because the plan doesn't have it any more. */
  async recordingSwitchedOff(organizationId: string): Promise<void> {
    const customerId = await this.subscriptions.customerOf(organizationId);
    if (customerId === undefined) return;
    const record = await this.subscriptions.find(customerId, new Date());
    if (record === undefined) return;
    await this.mail.toOwners({
      kind: "RECORDING_OFF_FOR_OWNERS",
      customerId,
      customerName: record.customer.name,
    });
  }
}
