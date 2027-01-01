/** What a plan allows. `null` is unlimited. */
export interface PlanLimits {
  readonly members: number | null;
  readonly storageBytes: number | null;
  readonly recording: boolean;
}

/** For one month, in the smallest unit of the currency. */
export interface Price {
  readonly amountMinor: number;
  readonly currency: string;
}

/** What a super admin says about a plan. */
export interface PlanValues {
  readonly name: string;
  readonly description?: string | undefined;
  readonly price?: Price | undefined;
  readonly trialDays: number;
  readonly limits: PlanLimits;
  readonly isVisible: boolean;
}

/** A plan as it is stored. */
export interface Plan extends PlanValues {
  readonly id: string;
  readonly isDefault: boolean;
  readonly retiredAt?: Date | undefined;
  readonly customerCount: number;
  readonly version: number;
}

/** What changes. `null` takes the description or the price away. */
export interface PlanChanges {
  readonly name?: string | undefined;
  readonly description?: string | null | undefined;
  readonly price?: Price | null | undefined;
  readonly trialDays?: number | undefined;
  readonly limits?: PlanLimits | undefined;
  readonly isVisible?: boolean | undefined;
  readonly isDefault?: true | undefined;
}

/** The plans, which the area `organizations` keeps. It checks the rules, and writes each change to the audit log. */
export abstract class PlanBook {
  /** The retired ones last. */
  abstract list(): Promise<readonly Plan[]>;
  abstract create(values: PlanValues, idempotencyKey?: string): Promise<Plan>;
  /** @param version - Of the plan that the person saw. */
  abstract change(
    id: string,
    version: number,
    changes: PlanChanges,
  ): Promise<Plan>;
  abstract remove(id: string): Promise<void>;
  abstract retire(id: string): Promise<Plan>;
  abstract unretire(id: string): Promise<Plan>;
}
