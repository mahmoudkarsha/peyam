import { Injectable } from "@nestjs/common";
import type { MemberCaller } from "@/shared/authentication/caller.js";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { OrganizationNotFoundError } from "../../../shared/organization.errors.js";
import { type Contact, ContactSettings } from "./ports/contact.js";
import { SubscriptionRepository } from "./ports/subscription.repository.js";
import { type SubscriptionView, viewOf } from "./subscription-view.js";

/** What the owners and admins of an organization see of the plan of their own customer. */
@Injectable()
export class OwnSubscription {
  constructor(
    private readonly subscriptions: SubscriptionRepository,
    private readonly contact: ContactSettings,
    private readonly uow: UnitOfWork,
  ) {}

  /** @throws OrganizationNotFoundError when it is gone. */
  async get({ organizationId }: MemberCaller): Promise<{
    subscription: SubscriptionView;
    contact: Contact;
  }> {
    const now = new Date();
    return this.uow.run(async () => {
      const id = await this.subscriptions.customerOf(organizationId);
      const record =
        id === undefined ? undefined : await this.subscriptions.find(id, now);
      if (record === undefined) throw new OrganizationNotFoundError();
      return { subscription: viewOf(record, now), contact: this.contact.get() };
    });
  }
}
