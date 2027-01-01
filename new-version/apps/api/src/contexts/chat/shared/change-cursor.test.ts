import { describe, expect, it } from "vitest";
import { ValidationFailedError } from "@/shared/errors/shared-errors.js";
import {
  type ChangeCursor,
  readChangeCursor,
  writeChangeCursor,
} from "./change-cursor.js";
import { snapshotFrom, snapshotText } from "./snapshot.js";

const issuedAt = new Date("2027-01-01T12:00:00.123Z");
/** The longest that there is. */
const database = 2n ** 63n - 1n;

describe("a cursor", () => {
  it.each<ChangeCursor>([
    { issuedAt, database, since: snapshotFrom("10:20:10,14,15") },
    {
      issuedAt,
      database,
      since: snapshotFrom("7:7:"),
      rest: {
        until: snapshotFrom("9:12:9"),
        position: { part: "CONVERSATIONS" },
      },
    },
    {
      issuedAt,
      database,
      since: snapshotFrom("7:7:"),
      rest: {
        until: snapshotFrom("9:12:9"),
        position: {
          part: "MESSAGES",
          after: { xid: 8n, id: "019b0000-0000-7000-8000-00000000000a" },
        },
      },
    },
  ])("is read as it was written", (cursor) => {
    expect(readChangeCursor(writeChangeCursor(cursor))).toEqual(cursor);
  });

  it("stays below 500 characters with very many open transactions, and then sends more instead of less", () => {
    const first = 2n ** 40n;
    const many = Array.from(
      { length: 400 },
      (_, at) => first + BigInt(at * 99),
    );
    const snapshot = { xmin: first, xmax: first + 99_999n, inProgress: many };
    const text = writeChangeCursor({
      issuedAt,
      database,
      since: snapshot,
      rest: {
        until: snapshot,
        position: {
          part: "REMOVALS",
          after: { xid: 0n, id: "019b0000-0000-7000-8000-00000000000a" },
        },
      },
    });

    expect(text.length).toBeLessThan(500);
    expect(readChangeCursor(text).since).toEqual({
      xmin: first,
      xmax: first,
      inProgress: [],
    });
  });

  it.each([
    "",
    "abc",
    "abc.1",
    "abc.1.1",
    "abc.1-0",
    "abc.1.0-0",
    "abc.1.1-0-5",
    "abc.1.1-0.1-0",
    "abc.1.1-0.1-0.x",
    "abc.1.1-0.1-0.m-1",
    "abc.1.1-0.1-0.m-1-zz",
    "abc.1.1-0.1-0.c.more",
    "abc.1.zzzzzzzzzzzzz-zzzzzzzzzzzzz",
    "ABC.1.1-0",
  ])("is refused when it isn't one: %s", (text) => {
    expect(() => readChangeCursor(text)).toThrow(ValidationFailedError);
  });
});

it("reads and writes a snapshot as Postgres does", () => {
  expect(snapshotText(snapshotFrom("10:20:10,14,15"))).toBe("10:20:10,14,15");
  expect(snapshotText(snapshotFrom("3:3:"))).toBe("3:3:");
});
