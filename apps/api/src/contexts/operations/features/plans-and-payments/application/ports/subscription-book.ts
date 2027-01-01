import type { Page } from "@/shared/http/page.js";
import type { PlanLimits } from "./plan-book.js";

/** A name with its ID. */
export interface Named {
  readonly id: string;
  readonly name: string;
}

/** What a customer has, and how much of it is used: numbers only. */
export interface CustomerSubscription {
  readonly customer: Named;
  readonly plan: Named;
  readonly nextPlan?: { readonly plan: Named } | undefined;
  readonly paidBy: "TRIAL" | "HAND";
  readonly access: "FULL" | "REMINDER" | "READ_ONLY";
  readonly endsAt: Date;
  readonly readOnlyFrom: Date;
  readonly isCancelled: boolean;
  readonly limits: PlanLimits;
  readonly extraLimits: Partial<PlanLimits>;
  readonly usage: { readonly members: number; readonly storageBytes: number };
  readonly storageLevel: "NORMAL" | "NEARLY_FULL" | "FULL";
  readonly note?: string | undefined;
}

/** Which ones to list. */
export const SUBSCRIPTION_FILTERS = [
  "ENDS_SOON",
  "LATE",
  "STORAGE_NEARLY_FULL",
] as const;

/** Which part of the list. */
export interface SubscriptionQuery {
  readonly filter?: (typeof SUBSCRIPTION_FILTERS)[number] | undefined;
  readonly limit: number;
  readonly after?: readonly [endsAt: Date, id: string] | undefined;
}

/** What a super admin changes about one customer. */
export interface SubscriptionChanges {
  readonly planId?: string | undefined;
  readonly paidUntil?: Date | undefined;
  readonly isCancelled?: boolean | undefined;
  readonly extraLimits?: Partial<PlanLimits> | undefined;
  readonly note?: string | undefined;
}

/** The subscriptions, which the area `organizations` keeps. It checks the rules, and writes each change to the audit log. */
export abstract class SubscriptionBook {
  /** Those that end first come first. */
  abstract list(query: SubscriptionQuery): Promise<Page<CustomerSubscription>>;
  abstract get(customerId: string): Promise<CustomerSubscription>;
  abstract change(
    customerId: string,
    changes: SubscriptionChanges,
  ): Promise<CustomerSubscription>;
}
