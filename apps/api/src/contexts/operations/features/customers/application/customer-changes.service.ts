import { Injectable } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { ConsoleLog } from "../../../shared/console-log.js";
import {
  CustomerDeletedError,
  CustomerNotFoundError,
  CustomerOwnerActiveError,
} from "../domain/customer.errors.js";
import {
  type CustomerChanges,
  differenceOf,
  ownerStatus,
} from "../domain/customer.js";
import { CustomerBook, type CustomerRecord } from "./ports/customer-book.js";
import { OwnerAccounts } from "./ports/owner-accounts.js";

/** What a super admin does with a customer that exists. */
@Injectable()
export class CustomerChangeService {
  constructor(
    private readonly customers: CustomerBook,
    private readonly owners: OwnerAccounts,
    private readonly log: ConsoleLog,
    private readonly uow: UnitOfWork,
  ) {}

  /**
   * Changes the number of organizations and the switches. A switch counts from the next request.
   *
   * @throws CustomerNotFoundError, CustomerDeletedError, CustomerLimitBelowOrganizationsError
   */
  async change(id: string, changes: CustomerChanges): Promise<void> {
    await this.uow.run(async () => {
      const customer = await this.find(id);
      const { before, after } = differenceOf(customer, changes);
      if (Object.keys(after).length === 0) return;
      await this.customers.change(id, after);
      await this.log.record({
        action: "customer.updated",
        target: { type: "customer", id },
        before: { ...before },
        metadata: { ...after },
      });
    });
  }

  /**
   * Emails the owner a new link and ends the earlier ones.
   *
   * @throws CustomerNotFoundError also when the owner's account is gone.
   * @throws CustomerDeletedError, CustomerOwnerActiveError
   */
  async invite(id: string): Promise<void> {
    await this.uow.run(async () => {
      const { owner, organizations, name } = await this.find(id);
      if (owner === undefined) throw new CustomerNotFoundError();
      if (ownerStatus(owner) === "ACTIVE") throw new CustomerOwnerActiveError();
      await this.owners.invite(owner.userId, organizations[0]?.name ?? name);
      await this.log.record({
        action: "customer.invitation-sent",
        target: { type: "customer", id },
      });
    });
  }

  private async find(id: string): Promise<CustomerRecord> {
    const customer = await this.customers.findAndHold(id);
    if (customer === undefined) throw new CustomerNotFoundError();
    if (customer.deletedAt !== undefined) throw new CustomerDeletedError();
    return customer;
  }
}
