const DAY_MS = 24 * 60 * 60_000;

/** So many days before the end, the super admins are told for the first time. */
const FIRST_DAYS = 30;
/** The last reminder, which the owners get too. */
export const LAST_DAYS = 7;

/** The last line that was passed on the way to the end. Undefined while there is more time. */
export function lineBefore(endsAt: Date, now: Date): number | undefined {
  const days = (endsAt.getTime() - now.getTime()) / DAY_MS;
  if (days <= LAST_DAYS) return LAST_DAYS;
  return days <= FIRST_DAYS ? FIRST_DAYS : undefined;
}

/**
 * The reminder that is due now.
 *
 * @param reminded - The line that counted when the end was set, or for which the last reminder was sent. So a trial of 14 days doesn't
 * begin with the reminder of 30.
 */
export function reminderDue(
  endsAt: Date,
  reminded: number | undefined,
  now: Date,
): number | undefined {
  const line = lineBefore(endsAt, now);
  if (line === undefined || now > endsAt) return undefined;
  return reminded === undefined || line < reminded ? line : undefined;
}
