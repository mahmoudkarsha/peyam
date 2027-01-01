import { Injectable } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import {
  CustomerDeletedError,
  CustomerNotFoundError,
} from "../../../shared/organization.errors.js";
import { lineBefore } from "../domain/reminders.js";
import {
  isCrossed,
  type StorageLevel,
  storageLevelOf,
} from "../domain/storage-level.js";
import { limitsOf, type Terms } from "../domain/subscription.js";
import { type PlanLetterKind, PlanMail } from "./ports/plan-mail.js";
import { PlanRepository } from "./ports/plan.repository.js";
import { PlanTasks } from "./ports/plan-tasks.js";
import {
  type SubscriptionRecord,
  SubscriptionRepository,
} from "./ports/subscription.repository.js";

const LETTERS = {
  NEARLY_FULL: ["STORAGE_NEARLY_FULL_FOR_OWNERS", "STORAGE_NEARLY_FULL_FOR_US"],
  FULL: ["STORAGE_FULL_FOR_OWNERS", "STORAGE_FULL_FOR_US"],
} as const satisfies Record<
  Exclude<StorageLevel, "NORMAL">,
  readonly [owners: PlanLetterKind, us: PlanLetterKind]
>;

/** Reads a subscription to change it, and stores it with everything that follows from the change. For the other classes of this feature. */
@Injectable()
export class SubscriptionKeeper {
  // oxlint-disable-next-line max-params -- Nest gives each by itself
  constructor(
    private readonly subscriptions: SubscriptionRepository,
    private readonly plans: PlanRepository,
    private readonly mail: PlanMail,
    private readonly tasks: PlanTasks,
    private readonly uow: UnitOfWork,
  ) {}

  /** @throws CustomerNotFoundError */
  async get(customerId: string, now: Date): Promise<SubscriptionRecord> {
    return this.uow.run(async () => {
      const found = await this.subscriptions.find(customerId, now);
      if (found === undefined) throw new CustomerNotFoundError();
      return found;
    });
  }

  /**
   * The same, and nothing about it changes until the transaction ends.
   *
   * @throws CustomerNotFoundError, CustomerDeletedError
   */
  async hold(customerId: string, now: Date): Promise<SubscriptionRecord> {
    await this.subscriptions.hold(customerId);
    const found = await this.get(customerId, now);
    if (found.customer.isDeleted) throw new CustomerDeletedError();
    return found;
  }

  /** Saves the new terms. Inside the transaction of {@link hold}. */
  async store(
    before: SubscriptionRecord,
    terms: Terms,
    now: Date,
  ): Promise<void> {
    const { id: customerId } = before.customer;
    const isSameEnd = terms.endsAt.getTime() === before.endsAt.getTime();
    await this.plans.noteUse(terms.plan.id);
    if (terms.nextPlan !== undefined)
      await this.plans.noteUse(terms.nextPlan.plan.id);
    await this.subscriptions.save(customerId, terms, {
      remindedDays: isSameEnd
        ? before.remindedDays
        : lineBefore(terms.endsAt, now),
      storageWarned: await this.warn({ ...before, ...terms }),
    });
    if (!limitsOf(terms).recording)
      await this.tasks.tellOrganizations(customerId);
  }

  /** Only what was noted about it changed, such as a reminder, or how much is stored. */
  async note(
    record: SubscriptionRecord,
    remindedDays = record.remindedDays,
  ): Promise<void> {
    const storageWarned = await this.warn(record);
    if (
      storageWarned === record.storageWarned &&
      remindedDays === record.remindedDays
    )
      return;
    await this.subscriptions.save(record.customer.id, record, {
      remindedDays,
      storageWarned,
    });
  }

  /** Emails the owners and us when the storage has crossed a line upwards. Returns the line that counts from now on. */
  private async warn(record: SubscriptionRecord): Promise<StorageLevel> {
    const { usage, storageWarned, customer } = record;
    const level = storageLevelOf(
      usage.storageBytes,
      limitsOf(record).storageBytes,
    );
    if (level === "NORMAL" || !isCrossed(storageWarned, level)) return level;
    const [forOwners, forUs] = LETTERS[level];
    const about = { customerId: customer.id, customerName: customer.name };
    await this.mail.toOwners({ ...about, kind: forOwners });
    await this.mail.toSuperAdmins({ ...about, kind: forUs });
    return level;
  }
}
