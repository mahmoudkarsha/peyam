import { describe, expect, it } from "vitest";
import type { Snapshot } from "../../../shared/snapshot.js";
import { ChangesCursorExpiredError } from "./change.errors.js";
import { cursorAfter, windowOf } from "./change-window.js";

const snapshot = (xmin: bigint): Snapshot => ({
  xmin,
  xmax: xmin,
  inProgress: [],
});
const database = 7n;
const at = (xmin: bigint) => ({ database, snapshot: snapshot(xmin) });
const now = new Date("2027-01-08T12:00:00Z");
const before = (ms: number) => new Date(now.getTime() - ms);
const WEEK_MS = 7 * 24 * 60 * 60_000;

describe("a list of changes", () => {
  it("goes from the cursor up to now, and the next one begins there", () => {
    const window = windowOf(
      { issuedAt: before(1000), database, since: snapshot(5n) },
      at(9n),
      now,
    );

    expect(window).toMatchObject({
      since: snapshot(5n),
      until: snapshot(9n),
      position: { part: "CONVERSATIONS" },
      isContinued: false,
    });
    expect(cursorAfter(window, undefined, now)).toEqual({
      issuedAt: now,
      database,
      since: snapshot(9n),
    });
  });

  it("keeps its end while it is read in parts", () => {
    const first = windowOf(
      { issuedAt: before(1000), database, since: snapshot(5n) },
      at(9n),
      now,
    );
    const cursor = cursorAfter(first, { part: "MESSAGES" }, now);

    expect(windowOf(cursor, at(20n), now)).toEqual({
      ...first,
      position: { part: "MESSAGES" },
      isContinued: true,
    });
  });
});

describe("a cursor", () => {
  const open = (issuedAt: Date, since: Snapshot) => () =>
    windowOf({ issuedAt, database, since }, at(9n), now);

  it("counts for 7 days", () => {
    expect(open(before(WEEK_MS), snapshot(5n))).not.toThrow();
    expect(open(before(WEEK_MS + 1), snapshot(5n))).toThrow(
      ChangesCursorExpiredError,
    );
  });

  it("doesn't count in a new database, also when that has counted past it", () => {
    const old = { issuedAt: before(0), database: 8n, since: snapshot(5n) };

    expect(() => windowOf(old, at(9n), now)).toThrow(ChangesCursorExpiredError);
  });

  it("doesn't count in a database that was set back, or when it is from the future", () => {
    expect(open(before(0), snapshot(10n))).toThrow(ChangesCursorExpiredError);
    expect(open(before(-WEEK_MS), snapshot(5n))).toThrow(
      ChangesCursorExpiredError,
    );
  });
});
