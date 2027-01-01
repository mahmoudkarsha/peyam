/** What the plan of the customer allows. Every call is inside the transaction that stores something. */
export abstract class StorageLimits {
  /** How much this organization may have stored at most, in bytes. Undefined when there is no limit. */
  abstract of(organizationId: string): Promise<number | undefined>;
  /** What it has stored now, after every change: the plan counts all organizations of a customer together. */
  abstract note(organizationId: string, usedBytes: number): Promise<void>;
}
