import { Injectable } from "@nestjs/common";
import { AuditLog } from "@/shared/audit/audit-log.js";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { EventPublisher } from "@/shared/events/event-publisher.js";
import { OrganizationSuspended } from "../../../shared/integration-events.js";
import { removalDateOf } from "../../../shared/organization-removal.js";
import {
  CustomerDeletedError,
  CustomerNotFoundError,
} from "../../../shared/organization.errors.js";
import { OrganizationSuspensions } from "../../organization-standing/index.js";
import {
  CustomerErasedError,
  CustomerNameWrongError,
  CustomerNotDeletedError,
} from "../domain/customer-deletion.errors.js";
import { ClosingNews } from "./ports/closing-news.js";
import { CustomerRecords } from "./ports/customer-records.js";
import { OrganizationRecords } from "./ports/organization-records.js";

/** What was closed or opened again. */
export interface ClosedCustomer {
  readonly organizationIds: readonly string[];
  /** Everybody in it, without super admins. Whoever keeps the logins ends theirs in the same transaction. */
  readonly userIds: readonly string[];
}

/**
 * Closes a customer with all of its organizations, and brings it back within 30 days. That a super admin asks is for the area `operations`
 * to check. Both are written to the audit log with the caller of the request.
 */
@Injectable()
export class CustomerDeletion {
  // oxlint-disable-next-line max-params -- Nest gives each by itself
  constructor(
    private readonly customers: CustomerRecords,
    private readonly organizations: OrganizationRecords,
    private readonly suspensions: OrganizationSuspensions,
    private readonly news: ClosingNews,
    private readonly events: EventPublisher,
    private readonly audit: AuditLog,
    private readonly uow: UnitOfWork,
  ) {}

  /**
   * Say `forgetStandings` after the transaction.
   *
   * @param name - As whoever deletes it wrote it.
   * @throws CustomerNotFoundError, CustomerDeletedError, CustomerNameWrongError
   */
  async delete(customerId: string, name: string): Promise<ClosedCustomer> {
    return this.uow.run(async () => {
      const customer = await this.customers.lock(customerId);
      if (customer === undefined) throw new CustomerNotFoundError();
      if (customer.deletedAt !== undefined) throw new CustomerDeletedError();
      if (customer.name !== name) throw new CustomerNameWrongError();
      const at = new Date();
      const organizationIds =
        await this.customers.lockOrganizations(customerId);
      // After that, or somebody who joins at this moment would stay logged in.
      const userIds = await this.customers.people(customerId);
      for (const id of organizationIds)
        // oxlint-disable-next-line no-await-in-loop -- one transaction has one connection
        await this.organizations.switchOff(id, at);
      await this.customers.markWithCustomer(organizationIds);
      await this.customers.markDeleted(customerId, at);
      await this.news.customerClosed(organizationIds);
      await this.audit.record({
        action: "customer.deleted",
        target: { type: "customer", id: customerId },
        metadata: {
          organizations: organizationIds.length,
          erasedFrom: removalDateOf(at).toISOString(),
        },
      });
      return { organizationIds, userIds };
    });
  }

  /**
   * Opens what was closed with the customer. What an owner deleted before stays deleted, and what we suspended stays suspended.
   *
   * @throws CustomerNotFoundError, CustomerNotDeletedError, CustomerErasedError
   */
  async restore(customerId: string): Promise<readonly string[]> {
    return this.uow.run(async () => {
      const customer = await this.customers.lock(customerId);
      if (customer === undefined) throw new CustomerNotFoundError();
      const { deletedAt } = customer;
      if (deletedAt === undefined) throw new CustomerNotDeletedError();
      if (removalDateOf(deletedAt) <= new Date())
        throw new CustomerErasedError();
      const organizationIds = await this.customers.bringBack(customerId);
      await this.audit.record({
        action: "customer.restored",
        target: { type: "customer", id: customerId },
        before: { deletedAt: deletedAt.toISOString() },
        metadata: { organizations: organizationIds.length },
      });
      return organizationIds;
    });
  }

  /** So that the next request of each organization sees it. */
  async forgetStandings(organizationIds: readonly string[]): Promise<void> {
    await Promise.all(
      organizationIds.map(async (id) => this.suspensions.forgetStanding(id)),
    );
  }

  /** What runs or waits for an organization ends, as when it is suspended. */
  async tellClosed(organizationId: string): Promise<void> {
    await this.uow.runFor(organizationId, async () => {
      const organization = await this.organizations.lock(organizationId);
      // It came back meanwhile.
      if (organization?.deletedAt === undefined) return;
      await this.events.publishReliably([
        new OrganizationSuspended(
          organizationId,
          organization.deletedAt.toISOString(),
        ),
      ]);
    });
  }
}
