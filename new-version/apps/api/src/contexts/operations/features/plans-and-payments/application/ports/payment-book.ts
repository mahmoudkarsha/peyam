import type { Page } from "@/shared/http/page.js";
import type { Named } from "./subscription-book.js";

/** Money that arrived. */
export interface Payment {
  readonly id: string;
  readonly customer: Named;
  readonly plan: Named;
  readonly months: number;
  /** In the smallest unit of the currency. */
  readonly amountMinor: number;
  readonly currency: string;
  /** A day, such as `2027-01-31`. */
  readonly receivedOn: string;
  readonly paidFrom: Date;
  readonly paidUntil: Date;
  readonly note?: string | undefined;
  readonly recordedByName: string;
  readonly cancelledAt?: Date | undefined;
  readonly cancelReason?: string | undefined;
  readonly createdAt: Date;
}

/** What a super admin writes down. */
export interface PaymentValues {
  readonly customerId: string;
  /** Missing: the present plan. */
  readonly planId?: string | undefined;
  readonly months: number;
  readonly amountMinor: number;
  readonly currency: string;
  readonly receivedOn: string;
  readonly note?: string | undefined;
}

/** Which part of the list. */
export interface PaymentQuery {
  readonly customerId?: string | undefined;
  readonly limit: number;
  readonly after?: readonly [createdAt: Date, id: string] | undefined;
}

/** The payments, which the area `organizations` keeps. It checks the rules, and writes each change to the audit log. */
export abstract class PaymentBook {
  /** The newest first. */
  abstract list(query: PaymentQuery): Promise<Page<Payment>>;
  abstract record(
    recordedBy: string,
    values: PaymentValues,
    idempotencyKey?: string,
  ): Promise<Payment>;
  /** Takes back the newest payment of a customer. */
  abstract cancel(id: string, reason?: string): Promise<Payment>;
}
