import { Injectable } from "@nestjs/common";
import { limitsOf } from "../domain/subscription.js";
import { SubscriptionRepository } from "./ports/subscription.repository.js";
import { SubscriptionKeeper } from "./subscription-keeper.js";

/**
 * The plan's side of the storage, for whoever keeps files and recordings. They count what one organization has stored. The limit is for all
 * organizations of a customer together, so this knows the number of each, and nothing else about what is stored.
 *
 * Every call is inside the transaction of the caller.
 */
@Injectable()
export class CustomerStorage {
  constructor(
    private readonly subscriptions: SubscriptionRepository,
    private readonly keeper: SubscriptionKeeper,
  ) {}

  /**
   * How much this organization may have stored at most, in bytes: the limit of the customer without what its other organizations have.
   * Undefined without a limit. Until the transaction ends, no other organization of the customer takes anything, so two at the same
   * moment never go over the limit together.
   */
  async limitFor(organizationId: string): Promise<number | undefined> {
    const customerId = await this.subscriptions.customerOf(organizationId);
    if (customerId === undefined)
      throw new Error(`Organization ${organizationId} has no customer`);
    await this.subscriptions.hold(customerId);
    const { storageBytes } = limitsOf(
      await this.keeper.get(customerId, new Date()),
    );
    if (storageBytes === null) return undefined;
    const others = await this.subscriptions.usedByOthers(
      customerId,
      organizationId,
    );
    return Math.max(storageBytes - others, 0);
  }

  /**
   * After every change, also of a recording, which counts even when there is no room. Emails the owners and us when 80 % or 100 % of the
   * customer's limit are crossed.
   *
   * @param usedBytes - What the organization has stored now, all together.
   */
  async note(organizationId: string, usedBytes: number): Promise<void> {
    const customerId = await this.subscriptions.customerOf(organizationId);
    // The organization is removed already, and now what it stored: nobody counts that any more.
    if (customerId === undefined) return;
    await this.subscriptions.hold(customerId);
    await this.subscriptions.noteStorage(customerId, organizationId, usedBytes);
    await this.keeper.note(await this.keeper.get(customerId, new Date()));
  }
}
