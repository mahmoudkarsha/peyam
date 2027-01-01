import { Injectable } from "@nestjs/common";
import { SubscriptionEndedError } from "@/shared/authorization/read-only.js";
import { PlanLimitReachedError } from "../domain/plan.errors.js";
import { accessOf } from "../domain/paid-time.js";
import { limitsOf } from "../domain/subscription.js";
import { SubscriptionRepository } from "./ports/subscription.repository.js";
import { SubscriptionKeeper } from "./subscription-keeper.js";

/** How many people a customer may have, in all of its organizations together. Somebody in two of them counts once. */
@Injectable()
export class PeopleLimit {
  constructor(
    private readonly subscriptions: SubscriptionRepository,
    private readonly keeper: SubscriptionKeeper,
  ) {}

  /**
   * Before somebody becomes a member, in the same transaction. Others who add somebody to this customer wait until it ends, so of many at
   * the same moment only as many get in as there is room for.
   *
   * @throws SubscriptionEndedError when the customer's time is over.
   * @throws PlanLimitReachedError
   */
  async takePlace(organizationId: string, userId: string): Promise<void> {
    const customerId = await this.subscriptions.customerOf(organizationId);
    if (customerId === undefined)
      throw new Error(`Organization ${organizationId} has no customer`);
    await this.takePlaceAt(customerId, userId);
  }

  /** The same, for an organization that is only made now. @throws CustomerDeletedError too. */
  async takePlaceAt(customerId: string, userId: string): Promise<void> {
    const now = new Date();
    const subscription = await this.keeper.hold(customerId, now);
    if (accessOf(subscription, now) === "READ_ONLY")
      throw new SubscriptionEndedError();
    const { members } = limitsOf(subscription);
    if (members === null || subscription.usage.members < members) return;
    if (await this.subscriptions.isCounted(customerId, userId)) return;
    throw new PlanLimitReachedError({ name: "MEMBERS", value: members });
  }
}
