import type { Page } from "@/shared/http/page.js";
import type { PaidBy } from "../../domain/paid-time.js";

/** What the subscription was before a payment. */
export interface TermsBefore {
  readonly planId: string;
  readonly nextPlanId?: string | undefined;
  /** ISO 8601, as the other times here. */
  readonly nextPlanAt?: string | undefined;
  readonly paidBy: PaidBy;
  readonly endsAt: string;
  readonly isCancelled: boolean;
}

/** Money that arrived. */
export interface PaymentRecord {
  readonly id: string;
  /** With the names of then. */
  readonly customer: { readonly id: string; readonly name: string };
  readonly plan: { readonly id: string; readonly name: string };
  readonly months: number;
  readonly amountMinor: number;
  readonly currency: string;
  /** A day, such as `2027-01-31`. */
  readonly receivedOn: string;
  readonly paidFrom: Date;
  readonly paidUntil: Date;
  readonly note?: string | undefined;
  /** Empty when the account is gone, or the customer was erased. */
  readonly recordedByName: string;
  readonly cancelledAt?: Date | undefined;
  /** What whoever took it back wrote. */
  readonly cancelReason?: string | undefined;
  readonly createdAt: Date;
}

/** A payment to keep. */
export type NewPaymentRecord = Omit<
  PaymentRecord,
  "recordedByName" | "cancelledAt" | "cancelReason" | "createdAt"
> & {
  readonly recordedBy: string;
  readonly before: TermsBefore;
  readonly idempotencyKey?: string | undefined;
};

/** Which part of the list. */
export interface PaymentQuery {
  readonly customerId?: string | undefined;
  readonly limit: number;
  readonly after?: readonly [createdAt: Date, id: string] | undefined;
}

/** The table `payments`. Nothing is ever deleted from it. Every call is inside a transaction. */
export abstract class PaymentRepository {
  /** The newest first. */
  abstract list(query: PaymentQuery): Promise<Page<PaymentRecord>>;
  abstract find(id: string): Promise<PaymentRecord | undefined>;
  /** Makes others who send the same key wait until the transaction ends. */
  abstract lockKey(idempotencyKey: string): Promise<void>;
  /** The payment that was recorded with this key in the last 24 hours. */
  abstract madeWith(idempotencyKey: string): Promise<string | undefined>;
  abstract add(payment: NewPaymentRecord): Promise<void>;
  /** The newest one of the customer that wasn't taken back. */
  abstract newestOf(
    customerId: string,
  ): Promise<{ readonly id: string; readonly before: TermsBefore } | undefined>;
  abstract cancel(id: string, at: Date, reason?: string): Promise<void>;
  /** They stay, without what was written about them and by whom. */
  abstract forgetPeople(customerId: string): Promise<void>;
}
