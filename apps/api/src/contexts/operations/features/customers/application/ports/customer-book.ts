import type { Page } from "@/shared/http/page.js";
import type { CustomerChanges, CustomerTerms } from "../../domain/customer.js";

/** The owner that the customer was made with. */
export interface OwnerRecord {
  readonly userId: string;
  readonly name: string;
  readonly email: string;
  readonly hasLoggedIn: boolean;
  readonly mustChangePassword: boolean;
}

/** An organization of a customer: never anything that is in it. */
export interface OrganizationRecord {
  readonly id: string;
  readonly name: string;
  readonly slug: string;
  readonly members: number;
}

/** A customer as it is stored, with its owner and organizations. */
export interface CustomerRecord extends CustomerTerms {
  readonly id: string;
  readonly name: string;
  readonly createdAt: Date;
  readonly deletedAt?: Date | undefined;
  /** Until then it can come back. Missing unless it is deleted. */
  readonly erasedFrom?: Date | undefined;
  /** Missing when the account is gone. */
  readonly owner?: OwnerRecord | undefined;
  readonly organizations: readonly OrganizationRecord[];
}

/** A customer to make, with its first organization. */
export interface CustomerOrder {
  readonly name: string;
  readonly maxOrganizations: number;
  readonly organizationName: string;
  readonly organizationSlug: string;
  readonly idempotencyKey?: string | undefined;
  /** Missing: the default plan. */
  readonly planId?: string | undefined;
  /** Until then it is paid. Missing: a trial. */
  readonly paidUntil?: Date | undefined;
}

/** Which part of the list. */
export interface CustomerQuery {
  /** A part of the name or of the owner's email, whatever the case. */
  readonly search?: string | undefined;
  readonly limit: number;
  readonly cursor?: string | undefined;
}

/** The customers, which the area `organizations` keeps. Each call joins the transaction that is open. */
export abstract class CustomerBook {
  /** The newest first. */
  abstract list(query: CustomerQuery): Promise<Page<CustomerRecord>>;
  abstract find(id: string): Promise<CustomerRecord | undefined>;
  /** The same, and nobody else changes it until the transaction ends. */
  abstract findAndHold(id: string): Promise<CustomerRecord | undefined>;
  abstract change(id: string, changes: CustomerChanges): Promise<void>;
  /** The customer that was made with this key. Others who send the same key wait until the transaction ends. */
  abstract madeWith(idempotencyKey: string): Promise<string | undefined>;
  /**
   * Makes the customer, its organization and the membership of the owner whom `makeOwner` makes.
   *
   * @throws DomainError with `ORGANIZATION_SLUG_TAKEN`, `PLAN_NOT_FOUND` or `PLAN_RETIRED`
   */
  abstract make(
    order: CustomerOrder,
    makeOwner: (organizationId: string) => Promise<string>,
  ): Promise<{ id: string; organizationId: string }>;
}
