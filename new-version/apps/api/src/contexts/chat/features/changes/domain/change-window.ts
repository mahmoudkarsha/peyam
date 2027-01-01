import type {
  ChangeCursor,
  ChangePosition,
} from "../../../shared/change-cursor.js";
import type { Snapshot } from "../../../shared/snapshot.js";
import { ChangesCursorExpiredError } from "./change.errors.js";

const DAY_MS = 24 * 60 * 60_000;
/** How long a cursor counts. */
const KEPT_MS = 7 * DAY_MS;
/** The clocks of two servers differ a little. */
const TOLERANCE_MS = 60_000;

/** Which changes one answer is about: those that ended after `since` and before `until`. */
export interface ChangeWindow {
  readonly issuedAt: Date;
  readonly since: Snapshot;
  readonly until: Snapshot;
  readonly position: ChangePosition;
  /** An answer before this one had the first part. */
  readonly isContinued: boolean;
}

/**
 * Begins a list of changes up to now, or goes on with one: that ends where it ended for its first part, or a list that is read slowly would
 * never end.
 *
 * @throws ChangesCursorExpiredError after 7 days, and when the database is another one than the cursor was made for.
 */
export function windowOf(
  { issuedAt, since, rest }: ChangeCursor,
  current: Snapshot,
  now: Date,
): ChangeWindow {
  const age = now.getTime() - issuedAt.getTime();
  // The numbers of transactions only go up. After a backup was put into a new database, they begin low again.
  const isOfOther = [since, rest?.until].some(
    (snapshot) => snapshot !== undefined && snapshot.xmax > current.xmax,
  );
  if (age > KEPT_MS || age < -TOLERANCE_MS || isOfOther)
    throw new ChangesCursorExpiredError();
  return {
    issuedAt,
    since,
    until: rest?.until ?? current,
    position: rest?.position ?? { part: "CONVERSATIONS" },
    isContinued: rest !== undefined,
  };
}

/** The cursor behind this answer. */
export function cursorAfter(
  { issuedAt, since, until }: ChangeWindow,
  next: ChangePosition | undefined,
  now: Date,
): ChangeCursor {
  return next === undefined
    ? { issuedAt: now, since: until }
    : { issuedAt, since, rest: { until, position: next } };
}
