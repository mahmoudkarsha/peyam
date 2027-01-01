import { isUUID } from "class-validator";
import { ValidationFailedError } from "@/shared/errors/shared-errors.js";
import type { Snapshot } from "./snapshot.js";

/** Where a list of changes goes on: conversations first, then messages, then what was removed. */
export interface ChangePosition {
  readonly part: "CONVERSATIONS" | "MESSAGES" | "REMOVALS";
  /** What was sent last of this part. Missing at its beginning. */
  readonly after?: { readonly xid: bigint; readonly id: string };
}

/** What an app keeps, to ask for the changes since. */
export interface ChangeCursor {
  readonly issuedAt: Date;
  /** The database whose transactions are counted here (`system_identifier` of Postgres). */
  readonly database: bigint;
  /** Everything that was finished then is known to the app. */
  readonly since: Snapshot;
  /** In the middle of a list of several parts: up to when it goes, and where. */
  readonly rest?: {
    readonly until: Snapshot;
    readonly position: ChangePosition;
  };
}

/** The longest text of a snapshot, so that two of them fit into a cursor of 500 characters. */
const LONGEST_SNAPSHOT = 200;
const LARGEST = 2n ** 63n;
const PARTS = {
  c: "CONVERSATIONS",
  m: "MESSAGES",
  r: "REMOVALS",
} as const satisfies Record<string, ChangePosition["part"]>;

/** Writes a cursor: an app keeps it and understands nothing of it. */
export function writeChangeCursor({
  issuedAt,
  database,
  since,
  rest,
}: ChangeCursor): string {
  const start = [
    issuedAt.getTime().toString(36),
    database.toString(36),
    writeSnapshot(since),
  ];
  return (
    rest === undefined
      ? start
      : [...start, writeSnapshot(rest.until), writePosition(rest.position)]
  ).join(".");
}

/**
 * Reads a cursor that an app sends back. Anybody can write one, and gets only their own changes with it. Every value is checked, because
 * Postgres refuses a wrong snapshot.
 *
 * @throws ValidationFailedError when it isn't one.
 */
export function readChangeCursor(text: string): ChangeCursor {
  const [time = "", database = "", since = "", until, position, ...more] =
    text.split(".");
  if (more.length > 0) throw wrongCursor();
  const issuedAt = new Date(Number(numberIn(time)));
  if (Number.isNaN(issuedAt.getTime())) throw wrongCursor();
  const start = {
    issuedAt,
    database: numberIn(database),
    since: readSnapshot(since),
  };
  if (until === undefined) return start;
  return {
    ...start,
    rest: {
      until: readSnapshot(until),
      position: readPosition(position ?? ""),
    },
  };
}

/** Each number is the distance to the one before, which is short. */
function writeSnapshot({ xmin, xmax, inProgress }: Snapshot): string {
  let last = xmin;
  const list = inProgress.map((xid) => {
    const distance = xid - last;
    last = xid;
    return distance.toString(36);
  });
  const text = [xmin.toString(36), (xmax - xmin).toString(36), ...list].join(
    "-",
  );
  if (text.length <= LONGEST_SNAPSHOT) return text;
  // Very many at once. As if nothing had been finished since the oldest of them: some changes come twice, and none is lost.
  return `${xmin.toString(36)}-0`;
}

function readSnapshot(text: string): Snapshot {
  const [xmin, length, ...distances] = text.split("-").map(numberIn);
  if (xmin === undefined || length === undefined || xmin === 0n)
    throw wrongCursor();
  const xmax = xmin + length;
  let last = xmin;
  const inProgress = distances.map((distance) => (last += distance));
  if (xmax >= LARGEST || inProgress.some((xid) => xid >= xmax))
    throw wrongCursor();
  return { xmin, xmax, inProgress };
}

function writePosition({ part, after }: ChangePosition): string {
  const [letter = ""] =
    Object.entries(PARTS).find(([, name]) => name === part) ?? [];
  if (after === undefined) return letter;
  return [letter, after.xid.toString(36), after.id.replaceAll("-", "")].join(
    "-",
  );
}

function readPosition(text: string): ChangePosition {
  const [letter = "", xid, hex, ...more] = text.split("-");
  const part = Object.entries(PARTS).find(([name]) => name === letter)?.[1];
  if (part === undefined || more.length > 0) throw wrongCursor();
  if (xid === undefined) return { part };
  const id = (hex ?? "").replace(
    /^(.{8})(.{4})(.{4})(.{4})(.{12})$/,
    "$1-$2-$3-$4-$5",
  );
  if (!isUUID(id)) throw wrongCursor();
  return { part, after: { xid: numberIn(xid), id } };
}

function numberIn(text: string): bigint {
  if (!/^[0-9a-z]{1,13}$/.test(text)) throw wrongCursor();
  let value = 0n;
  for (const digit of text) value = value * 36n + BigInt(parseInt(digit, 36));
  if (value >= LARGEST) throw wrongCursor();
  return value;
}

function wrongCursor(): ValidationFailedError {
  return new ValidationFailedError([{ field: "cursor", code: "WRONG_FORMAT" }]);
}
