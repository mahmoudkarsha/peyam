const DAY_MS = 24 * 60 * 60_000;

/** So long everything goes on working after the paid time, so that a transfer can be late. */
const GRACE_DAYS = 14;

/** `TRIAL`: some days without paying. `HAND`: somebody wrote down that it is paid. */
export type PaidBy = "TRIAL" | "HAND";

/** What a customer may do with the time that is paid. */
export type Access = "FULL" | "REMINDER" | "READ_ONLY";

/** Until when a customer may use the product. */
export interface PaidTime {
  readonly paidBy: PaidBy;
  readonly endsAt: Date;
  readonly isCancelled: boolean;
}

/** From the moment after this one it is read-only. A trial, and who cancelled, get no further days. */
export function readOnlyFrom({ paidBy, endsAt, isCancelled }: PaidTime): Date {
  const grace = paidBy === "HAND" && !isCancelled ? GRACE_DAYS : 0;
  return new Date(endsAt.getTime() + grace * DAY_MS);
}

/** The date decides at every request. No job has to run for it. */
export function accessOf(time: PaidTime, now: Date): Access {
  if (now <= time.endsAt) return "FULL";
  return now <= readOnlyFrom(time) ? "REMINDER" : "READ_ONLY";
}

/** The end of a trial that begins now. */
export function trialEnd(now: Date, days: number): Date {
  return new Date(now.getTime() + days * DAY_MS);
}

/**
 * Which time a payment pays for. It goes on from the day until which it was paid, so who pays early or a little late neither loses nor
 * gains a day. It begins now after a trial, after a cancellation, and when it was read-only.
 */
export function paidPeriod(
  time: PaidTime,
  months: number,
  now: Date,
): { from: Date; until: Date } {
  const goesOn =
    time.paidBy === "HAND" &&
    !time.isCancelled &&
    accessOf(time, now) !== "READ_ONLY";
  const from = goesOn ? time.endsAt : now;
  return { from, until: monthsAfter(from, months) };
}

/** The same day and time, months later. From the 31st it is the last day of a shorter month. */
export function monthsAfter(from: Date, months: number): Date {
  const until = new Date(from);
  until.setUTCDate(1);
  until.setUTCMonth(until.getUTCMonth() + months);
  const lastDay = new Date(
    Date.UTC(until.getUTCFullYear(), until.getUTCMonth() + 1, 0),
  ).getUTCDate();
  until.setUTCDate(Math.min(from.getUTCDate(), lastDay));
  return until;
}
