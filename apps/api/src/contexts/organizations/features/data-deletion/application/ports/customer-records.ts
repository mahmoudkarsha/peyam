/** What is known of a customer that is deleted or comes back. */
export interface DeletableCustomer {
  readonly id: string;
  readonly name: string;
  /** Since then it is closed. */
  readonly deletedAt?: Date | undefined;
  /** The person with whom it was made. Missing when their account is gone. */
  readonly ownerUserId?: string | undefined;
}

/** The table `customers`, with its organizations and people. Each call is inside a transaction. */
export abstract class CustomerRecords {
  /** Nobody else changes it until the transaction ends. */
  abstract lock(customerId: string): Promise<DeletableCustomer | undefined>;
  /** The organizations that are in use, in the order of their IDs. Nobody else changes them, or joins one, until the transaction ends. */
  abstract lockOrganizations(customerId: string): Promise<readonly string[]>;
  /** Everybody in any of its organizations, without super admins. */
  abstract people(customerId: string): Promise<readonly string[]>;
  abstract markDeleted(customerId: string, at: Date): Promise<void>;
  /** Those that were switched off now come back with the customer. Others that were deleted before don't. */
  abstract markWithCustomer(organizationIds: readonly string[]): Promise<void>;
  /** The customer, and the organizations that were closed with it. Returns their IDs. */
  abstract bringBack(customerId: string): Promise<readonly string[]>;
  /** The customers that were deleted before this time and have no organization left. */
  abstract emptyBefore(before: Date): Promise<readonly string[]>;
  abstract hasOrganizations(customerId: string): Promise<boolean>;
  abstract remove(customerId: string): Promise<void>;
}
