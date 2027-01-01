/** How long a customer who left can still come back, or take what they forgot (TENANT-07b). Until then the rows stay as they are. */
export const REMOVAL_DAYS = 30;

const DAY_MS = 24 * 60 * 60_000;

/** When the data of an organization that was deleted then goes. */
export function removalDateOf(deletedAt: Date): Date {
  return new Date(deletedAt.getTime() + REMOVAL_DAYS * DAY_MS);
}

/** The date for a person, such as `2027-01-25`. */
export function removalDayOf(deletedAt: Date): string {
  return removalDateOf(deletedAt).toISOString().slice(0, 10);
}
