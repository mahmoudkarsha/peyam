/**
 * What became of a notification.
 *
 * - `SENT`: the push service has it.
 * - `GONE`: the browser or phone no longer exists for the push service, so we forget it.
 * - `LATER`: no answer, or too much at once. Worth another try.
 * - `REFUSED`: it will be refused again. Somebody has to look at it.
 */
export type Delivery = "SENT" | "GONE" | "LATER" | "REFUSED";

/** What the answer of a push service means (RFC 8030, and Firebase answers alike). A redirect is never followed, so it is refused. */
export function deliveryOfStatus(status: number): Delivery {
  if (status >= 200 && status < 300) return "SENT";
  if (status === 404 || status === 410) return "GONE";
  if (status === 408 || status === 429 || status >= 500) return "LATER";
  return "REFUSED";
}

/** How many seconds a push service keeps a notification for somebody who can't be reached. At least one. */
export function secondsUntil(until: Date, now = new Date()): number {
  return Math.max(1, Math.round((until.getTime() - now.getTime()) / 1000));
}
