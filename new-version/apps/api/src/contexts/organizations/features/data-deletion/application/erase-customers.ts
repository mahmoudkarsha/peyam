import { Injectable, Logger } from "@nestjs/common";
import { AuditLog } from "@/shared/audit/audit-log.js";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { EventPublisher } from "@/shared/events/event-publisher.js";
import { PeopleLeftBehind } from "../../../shared/integration-events.js";
import {
  REMOVAL_DAYS,
  removalDateOf,
} from "../../../shared/organization-removal.js";
import { Subscriptions } from "../../subscriptions/index.js";
import { CustomerRecords } from "./ports/customer-records.js";

const DAY_MS = 24 * 60 * 60_000;

/** The last step for a deleted customer: its organizations are gone, and now it goes itself. Payments stay with its name. */
@Injectable()
export class EraseCustomers {
  private readonly logger = new Logger(EraseCustomers.name);

  // oxlint-disable-next-line max-params -- Nest gives each by itself
  constructor(
    private readonly customers: CustomerRecords,
    private readonly subscriptions: Subscriptions,
    private readonly audit: AuditLog,
    private readonly events: EventPublisher,
    private readonly uow: UnitOfWork,
  ) {}

  async run(now = new Date()): Promise<void> {
    const before = new Date(now.getTime() - REMOVAL_DAYS * DAY_MS);
    const due = await this.uow.run(async () =>
      this.customers.emptyBefore(before),
    );
    for (const id of due) {
      try {
        // oxlint-disable-next-line no-await-in-loop -- each in a transaction of its own
        await this.erase(id, now);
      } catch (error) {
        this.logger.error(
          { err: error, customerId: id },
          "a deleted customer could not be erased",
        );
      }
    }
  }

  private async erase(id: string, now: Date): Promise<void> {
    await this.uow.run(async () => {
      const customer = await this.customers.lock(id);
      const { deletedAt, ownerUserId } = customer ?? {};
      if (deletedAt === undefined || removalDateOf(deletedAt) > now) return;
      if (await this.customers.hasOrganizations(id)) return;
      await this.subscriptions.erase(id);
      await this.customers.remove(id);
      // They may have left their last organization before, and belong to nobody else.
      if (ownerUserId !== undefined)
        await this.events.publishReliably([
          new PeopleLeftBehind([ownerUserId], now.toISOString()),
        ]);
      await this.audit.record({
        action: "customer.erased",
        target: { type: "customer", id },
        actor: { type: "SYSTEM", id: "erase-customers" },
      });
    });
  }
}
