import { Injectable } from "@nestjs/common";
import { AccountInOtherCustomerError } from "../../../shared/organization.errors.js";
import { PersonCustomers } from "./ports/person-customers.js";

/**
 * One email address belongs to one customer only. Whoever makes a membership asks `enter` first, in the same transaction: so of two
 * customers who take somebody in at the same moment, only the first one gets them.
 */
@Injectable()
export class OneCustomer {
  constructor(private readonly customers: PersonCustomers) {}

  /**
   * Before somebody becomes a member of an organization of this customer.
   *
   * @throws AccountInOtherCustomerError when they are in an organization of another one.
   */
  async enter(userId: string, customerId: string): Promise<void> {
    await this.customers.hold(userId);
    refuseOthers(await this.customers.ofPerson(userId), customerId);
  }

  /** The same, for an organization that exists. */
  async enterOrganization(
    userId: string,
    organizationId: string,
  ): Promise<void> {
    await this.enter(userId, await this.customerOf(organizationId));
  }

  /**
   * Only looks, for somebody who can't be taken in yet, such as with an invitation.
   *
   * @throws AccountInOtherCustomerError when whoever has this address is in an organization of another customer.
   */
  async refuseAddress(email: string, organizationId: string): Promise<void> {
    refuseOthers(
      await this.customers.ofAddress(email),
      await this.customerOf(organizationId),
    );
  }

  private async customerOf(organizationId: string): Promise<string> {
    const id = await this.customers.ofOrganization(organizationId);
    if (id === undefined)
      throw new Error(`Organization ${organizationId} has no customer`);
    return id;
  }
}

function refuseOthers(found: readonly string[], customerId: string): void {
  if (found.some((id) => id !== customerId))
    throw new AccountInOtherCustomerError();
}
