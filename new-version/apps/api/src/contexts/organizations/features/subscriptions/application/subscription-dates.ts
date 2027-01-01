import { Injectable, Logger } from "@nestjs/common";
import { AuditLog } from "@/shared/audit/audit-log.js";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { LAST_DAYS, reminderDue } from "../domain/reminders.js";
import { PlanMail } from "./ports/plan-mail.js";
import { PlanTasks } from "./ports/plan-tasks.js";
import { SubscriptionRepository } from "./ports/subscription.repository.js";
import { SubscriptionKeeper } from "./subscription-keeper.js";

/**
 * What happens on a day: reminders, and what has to be done when a smaller plan begins. Nothing here decides what a customer may do. That
 * is for the date alone, so a run that is late or missing changes nothing about it.
 */
@Injectable()
export class SubscriptionDates {
  private readonly logger = new Logger(SubscriptionDates.name);

  // oxlint-disable-next-line max-params -- Nest gives each by itself
  constructor(
    private readonly subscriptions: SubscriptionRepository,
    private readonly keeper: SubscriptionKeeper,
    private readonly mail: PlanMail,
    private readonly tasks: PlanTasks,
    private readonly audit: AuditLog,
    private readonly uow: UnitOfWork,
  ) {}

  /** The plan counts already, by its date. This notes it, and has its organizations look at what they may still do. */
  async beginNextPlans(now = new Date()): Promise<void> {
    await this.uow.run(async () => {
      for (const customerId of await this.subscriptions.beginNextPlans(now)) {
        // oxlint-disable-next-line no-await-in-loop -- one transaction has one connection
        const { plan } = await this.keeper.get(customerId, now);
        // oxlint-disable-next-line no-await-in-loop
        await this.tasks.tellOrganizations(customerId);
        // oxlint-disable-next-line no-await-in-loop
        await this.audit.record({
          action: "subscription.next-plan-began",
          target: { type: "customer", id: customerId },
          actor: { type: "SYSTEM", id: "subscription-dates" },
          metadata: { planId: plan.id, plan: plan.name },
        });
      }
    });
  }

  /** Each customer in a transaction of its own, so that one that fails stops no other. */
  async remind(now = new Date()): Promise<void> {
    const ids = await this.uow.run(async () =>
      this.subscriptions.customerIds(),
    );
    for (const customerId of ids) {
      try {
        // oxlint-disable-next-line no-await-in-loop
        await this.remindOne(customerId, now);
      } catch (error) {
        this.logger.error(
          { err: error, customerId },
          "the reminder of a subscription failed",
        );
      }
    }
  }

  private async remindOne(customerId: string, now: Date): Promise<void> {
    await this.uow.run(async () => {
      const record = await this.keeper.hold(customerId, now);
      const { customer, endsAt, remindedDays } = record;
      const line = reminderDue(endsAt, remindedDays, now);
      if (line !== undefined) {
        const about = {
          customerId,
          customerName: customer.name,
          day: endsAt.toISOString().slice(0, 10),
        };
        await this.mail.toSuperAdmins({ ...about, kind: "ENDS_SOON_FOR_US" });
        if (line === LAST_DAYS)
          await this.mail.toOwners({ ...about, kind: "ENDS_SOON_FOR_OWNERS" });
      }
      // Also the storage: the limit of a plan can have changed since somebody stored something.
      await this.keeper.note(record, line ?? remindedDays);
    });
  }
}
