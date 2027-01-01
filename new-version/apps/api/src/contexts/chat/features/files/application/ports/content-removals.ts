/**
 * The contents that are still to be deleted from the storage. It is written in the transaction that deletes the row, so nothing is
 * forgotten when the storage or the app stops. Every call is inside `runFor(organizationId, …)`.
 */
export abstract class ContentRemovals {
  abstract add(organizationId: string, keys: readonly string[]): Promise<void>;
  /** The oldest. */
  abstract next(max: number): Promise<string[]>;
  abstract done(keys: readonly string[]): Promise<void>;
}
