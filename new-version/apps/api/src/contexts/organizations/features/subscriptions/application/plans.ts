import { randomUUIDv7 } from "node:crypto";
import { Injectable } from "@nestjs/common";
import { AuditLog } from "@/shared/audit/audit-log.js";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { ConcurrentChangeError } from "@/shared/errors/shared-errors.js";
import { limitsWith } from "../domain/limits.js";
import {
  PlanInUseError,
  PlanIsDefaultError,
  PlanNameTakenError,
  PlanNotFoundError,
  PlanRetiredError,
} from "../domain/plan.errors.js";
import {
  type PlanRecord,
  PlanRepository,
  type PlanValues,
  type Price,
} from "./ports/plan.repository.js";
import { PlanTasks } from "./ports/plan-tasks.js";

/** What a super admin changes about a plan. `null` takes the description or the price away. */
export interface PlanChanges {
  readonly name?: string | undefined;
  readonly description?: string | null | undefined;
  readonly price?: Price | null | undefined;
  readonly trialDays?: number | undefined;
  readonly limits?: PlanValues["limits"] | undefined;
  readonly isVisible?: boolean | undefined;
  readonly isDefault?: true | undefined;
}

/**
 * The plans, which super admins make. Who may call it is for the area `operations` to check. Each change is written to the audit log with
 * the caller of the request, from what to what.
 */
@Injectable()
export class Plans {
  constructor(
    private readonly plans: PlanRepository,
    private readonly tasks: PlanTasks,
    private readonly audit: AuditLog,
    private readonly uow: UnitOfWork,
  ) {}

  /** All of them, the retired ones last. */
  async list(): Promise<readonly PlanRecord[]> {
    return this.uow.run(async () => this.plans.list());
  }

  /** What a customer can ask for: visible and not retired, the cheapest first. One without a price comes last. */
  async offered(): Promise<readonly PlanRecord[]> {
    const plans = await this.list();
    const priceOf = ({ price }: PlanRecord) =>
      price?.amountMinor ?? Number.POSITIVE_INFINITY;
    return plans
      .filter(({ isVisible, retiredAt }) => isVisible && !retiredAt)
      .toSorted((a, b) => {
        const [one, other] = [priceOf(a), priceOf(b)];
        return one === other ? sizeOf(a) - sizeOf(b) : one - other;
      });
  }

  /**
   * The same key gives the same plan.
   *
   * @throws PlanNameTakenError
   */
  async create(
    values: PlanValues,
    idempotencyKey?: string,
  ): Promise<PlanRecord> {
    return this.uow.run(async () => {
      await this.plans.lock();
      const before =
        idempotencyKey === undefined
          ? undefined
          : await this.plans.madeWith(idempotencyKey);
      if (before !== undefined) return before;
      if (await this.plans.isNameTaken(values.name))
        throw new PlanNameTakenError();
      const id = randomUUIDv7();
      await this.plans.add({ ...values, id }, idempotencyKey);
      const plan = await this.get(id);
      await this.audit.record({
        action: "plan.created",
        target: { type: "plan", id },
        metadata: summaryOf(plan),
      });
      return plan;
    });
  }

  /**
   * It counts at once for everybody who has the plan, and takes nothing away.
   *
   * @param version - Of the plan that the person saw.
   * @throws PlanNotFoundError, ConcurrentChangeError, PlanNameTakenError
   * @throws PlanRetiredError when a retired one is to become the default.
   */
  async change(
    id: string,
    version: number,
    changes: PlanChanges,
  ): Promise<PlanRecord> {
    return this.uow.run(async () => {
      await this.plans.lock();
      const before = await this.get(id);
      if (before.version !== version) throw new ConcurrentChangeError();
      const after = changed(before, changes);
      if (after.isDefault && after.retiredAt !== undefined)
        throw new PlanRetiredError();
      if (await this.plans.isNameTaken(after.name, id))
        throw new PlanNameTakenError();
      await this.store("plan.updated", before, after);
      return this.get(id);
    });
  }

  /**
   * Only one that no customer ever had.
   *
   * @throws PlanNotFoundError, PlanIsDefaultError, PlanInUseError
   */
  async remove(id: string): Promise<void> {
    await this.uow.run(async () => {
      await this.plans.lock();
      const plan = await this.get(id);
      if (plan.isDefault) throw new PlanIsDefaultError();
      if (plan.wasUsed) throw new PlanInUseError();
      await this.plans.remove(id);
      await this.audit.record({
        action: "plan.deleted",
        target: { type: "plan", id },
        before: summaryOf(plan),
      });
    });
  }

  /**
   * Nobody new gets it. Who has it keeps it.
   *
   * @throws PlanNotFoundError, PlanIsDefaultError
   */
  async retire(id: string): Promise<PlanRecord> {
    return this.uow.run(async () => {
      await this.plans.lock();
      const before = await this.get(id);
      if (before.isDefault) throw new PlanIsDefaultError();
      await this.store("plan.retired", before, {
        ...before,
        retiredAt: before.retiredAt ?? new Date(),
      });
      return this.get(id);
    });
  }

  /** @throws PlanNotFoundError */
  async unretire(id: string): Promise<PlanRecord> {
    return this.uow.run(async () => {
      await this.plans.lock();
      const before = await this.get(id);
      await this.store("plan.unretired", before, {
        ...before,
        retiredAt: undefined,
      });
      return this.get(id);
    });
  }

  private async get(id: string): Promise<PlanRecord> {
    const plan = await this.plans.find(id);
    if (plan === undefined) throw new PlanNotFoundError();
    return plan;
  }

  /** Nothing is written when nothing differs. */
  private async store(
    action: "plan.updated" | "plan.retired" | "plan.unretired",
    before: PlanRecord,
    after: PlanRecord,
  ): Promise<void> {
    const [was, is] = [summaryOf(before), summaryOf(after)];
    const names = Object.keys(is).filter((name) => was[name] !== is[name]);
    if (names.length === 0) return;
    const pick = (from: PlanSummary) =>
      Object.fromEntries(names.map((name) => [name, from[name] ?? null]));
    await this.plans.save(after);
    await this.audit.record({
      action,
      target: { type: "plan", id: after.id },
      before: pick(was),
      metadata: pick(is),
    });
    if (before.limits.recording && !after.limits.recording)
      for (const customerId of await this.plans.customersOf(after.id))
        // oxlint-disable-next-line no-await-in-loop -- one transaction has one connection
        await this.tasks.tellOrganizations(customerId);
  }
}

function changed(before: PlanRecord, changes: PlanChanges): PlanRecord {
  const { description, price } = changes;
  return {
    ...before,
    name: changes.name ?? before.name,
    description:
      description === undefined
        ? before.description
        : (description ?? undefined),
    price: price === undefined ? before.price : (price ?? undefined),
    trialDays: changes.trialDays ?? before.trialDays,
    limits: limitsWith(before.limits, changes.limits ?? {}),
    isVisible: changes.isVisible ?? before.isVisible,
    isDefault: changes.isDefault ?? before.isDefault,
  };
}

/** For two plans with the same price, or without one. */
function sizeOf({ limits }: PlanRecord): number {
  return limits.members ?? Number.MAX_SAFE_INTEGER;
}

type PlanSummary = Readonly<Record<string, string | number | boolean | null>>;

/** For the audit log. `null` is unlimited, or that there is none. */
function summaryOf(plan: PlanRecord): PlanSummary {
  return {
    name: plan.name,
    description: plan.description ?? null,
    priceAmountMinor: plan.price?.amountMinor ?? null,
    priceCurrency: plan.price?.currency ?? null,
    trialDays: plan.trialDays,
    membersLimit: plan.limits.members,
    storageBytesLimit: plan.limits.storageBytes,
    recording: plan.limits.recording,
    isVisible: plan.isVisible,
    isDefault: plan.isDefault,
    retiredAt: plan.retiredAt?.toISOString() ?? null,
  };
}
