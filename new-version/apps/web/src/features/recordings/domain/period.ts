/** A day as the field for a date gives it: "2026-12-31". */
const DAY = /^\d{4}-\d{2}-\d{2}$/;

function startOf(day: string | undefined, later: 0 | 1): string | undefined {
  if (day === undefined || !DAY.test(day)) return undefined;
  const [year = 0, month = 1, date = 1] = day.split("-").map(Number);
  // At midnight where the user is, not in Greenwich.
  const moment = new Date(year, month - 1, date + later);
  return Number.isNaN(moment.getTime()) ? undefined : moment.toISOString();
}

/** From the beginning of the first day to the end of the last one. What is no day is left out. */
export function periodOf(
  from: string | undefined,
  to: string | undefined,
): { startedFrom?: string; startedBefore?: string } {
  const startedFrom = startOf(from, 0);
  const startedBefore = startOf(to, 1);
  return {
    ...(startedFrom !== undefined && { startedFrom }),
    ...(startedBefore !== undefined && { startedBefore }),
  };
}
