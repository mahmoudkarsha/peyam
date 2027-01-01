import type { PlanLimits } from "../../domain/limits.js";

/** What a plan costs for one month. It is only shown: nothing is worked out from it. */
export interface Price {
  /** In the smallest unit. */
  readonly amountMinor: number;
  readonly currency: string;
}

/** What super admins decide about a plan. */
export interface PlanValues {
  readonly name: string;
  readonly description?: string | undefined;
  readonly price?: Price | undefined;
  readonly trialDays: number;
  readonly limits: PlanLimits;
  /** Whether the owners and admins of organizations see it. */
  readonly isVisible: boolean;
}

/** A plan as it is stored. */
export interface PlanRecord extends PlanValues {
  readonly id: string;
  /** New customers get it. There is always exactly one. */
  readonly isDefault: boolean;
  readonly retiredAt?: Date | undefined;
  /** Whether a customer ever had it. */
  readonly wasUsed: boolean;
  /** How many customers have it, or get it next. */
  readonly customerCount: number;
  readonly version: number;
}

/** The table `plans`. Every call is inside a transaction. */
export abstract class PlanRepository {
  /** Makes everybody else who changes any plan wait until the transaction ends. */
  abstract lock(): Promise<void>;
  /** In the order of their names, the retired ones last. */
  abstract list(): Promise<PlanRecord[]>;
  abstract find(id: string): Promise<PlanRecord | undefined>;
  /** The one for new customers. */
  abstract default(): Promise<PlanRecord>;
  /** The plan that was made with this key in the last 24 hours. */
  abstract madeWith(idempotencyKey: string): Promise<PlanRecord | undefined>;
  /** Whether another plan has this name, whatever the case. */
  abstract isNameTaken(name: string, exceptId?: string): Promise<boolean>;
  abstract add(
    plan: PlanValues & { readonly id: string },
    idempotencyKey: string | undefined,
  ): Promise<void>;
  /** Counts the version up. */
  abstract save(plan: PlanRecord): Promise<void>;
  abstract remove(id: string): Promise<void>;
  /** From now on it can't be deleted any more. */
  abstract noteUse(id: string): Promise<void>;
  /** The customers who have it now. */
  abstract customersOf(id: string): Promise<string[]>;
}
