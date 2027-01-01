import type { Page } from "@/shared/http/page.js";

/** What a super admin changes about a customer. */
export interface CustomerTerms {
  readonly maxOrganizations: number;
  readonly loginEnabled: boolean;
  readonly registrationEnabled: boolean;
}

/** The person with whom the customer was made. */
export interface CustomerOwner {
  readonly userId: string;
  readonly name: string;
  readonly email: string;
  readonly hasLoggedIn: boolean;
  readonly mustChangePassword: boolean;
}

/** An organization of a customer: never anything that is in it. */
export interface CustomerOrganizationEntry {
  readonly id: string;
  readonly name: string;
  readonly slug: string;
  readonly members: number;
}

/** A customer as it is stored, with its owner and organizations. */
export interface CustomerRecord extends CustomerTerms {
  readonly id: string;
  readonly name: string;
  readonly organizationCount: number;
  readonly createdAt: Date;
  /** Since then it is closed. It can come back until its data is erased. */
  readonly deletedAt?: Date | undefined;
  /** Missing unless it is deleted. */
  readonly erasedFrom?: Date | undefined;
  /** Missing when the account is gone. */
  readonly owner?: CustomerOwner | undefined;
  /** The oldest first. */
  readonly organizations: readonly CustomerOrganizationEntry[];
}

/** Which part of a list. */
export interface ListQuery {
  /** Whatever the case. Nothing in it is a wildcard. */
  readonly search?: string | undefined;
  readonly limit: number;
  /** The ID of the last entry of the page before. */
  readonly cursor?: string | undefined;
}

/** A customer to make, with its first organization. */
export interface CustomerOrder {
  readonly name: string;
  readonly maxOrganizations: number;
  readonly organizationName: string;
  readonly organizationSlug: string;
  readonly idempotencyKey?: string | undefined;
}

/** The tables `customers`, `organizations` and `members`. Every call is inside a transaction. */
export abstract class CustomerRepository {
  /** The newest first. The search is for a part of the name or of the owner's email address. */
  abstract list(query: ListQuery): Promise<Page<CustomerRecord>>;
  abstract find(id: string): Promise<CustomerRecord | undefined>;
  /** Nobody else changes it until the transaction ends. */
  abstract hold(id: string): Promise<void>;
  abstract change(id: string, changes: Partial<CustomerTerms>): Promise<void>;
  /** Makes others who send the same key wait until the transaction ends. */
  abstract lockKey(idempotencyKey: string): Promise<void>;
  /** The customer that was made with this key in the last 24 hours. An older key is free again. */
  abstract idMadeWith(idempotencyKey: string): Promise<string | undefined>;
  /** Makes both, still without an owner. False when another organization has the slug. */
  abstract add(
    order: CustomerOrder & {
      readonly id: string;
      readonly organizationId: string;
    },
  ): Promise<boolean>;
  abstract giveOwner(
    customerId: string,
    organizationId: string,
    userId: string,
  ): Promise<void>;
}
