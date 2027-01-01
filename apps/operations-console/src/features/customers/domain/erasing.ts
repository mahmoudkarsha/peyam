/** How long a deleted customer can come back (ADR and `restoreCustomer`). */
const DAYS = 30;

/** From when a customer is erased that is deleted now. */
export function erasedFromIfDeleted(now: Date = new Date()): string {
  return new Date(now.getTime() + DAYS * 24 * 60 * 60 * 1000).toISOString();
}
