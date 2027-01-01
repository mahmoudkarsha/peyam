import { describe, expect, test } from "vitest";
import { isExpired } from "./link";
import { periodOf } from "./period";
import { actionsFor, namesOf } from "./recording";

describe("what can be done", () => {
  test.each([
    ["READY", true, { open: true, delete: true }],
    ["READY", false, { open: true, delete: false }],
    ["RECORDING", true, { open: false, delete: false }],
    ["FAILED", true, { open: false, delete: true }],
  ] as const)("%s, may delete %s", (status, mayDelete, expected) => {
    expect(actionsFor(status, mayDelete)).toEqual(expected);
  });
});

test("a call is named after its group, or the people in it", () => {
  const participants = [{ name: "Rojda" }, { name: "Dilan" }];
  expect(namesOf({ conversationName: "Team", participants })).toEqual(["Team"]);
  expect(namesOf({ participants })).toEqual(["Rojda", "Dilan"]);
});

test("the last day counts as a whole, at the user's midnight", () => {
  const period = periodOf("2026-12-31", "2026-12-31");
  expect(period).toEqual({
    startedFrom: new Date(2026, 11, 31).toISOString(),
    startedBefore: new Date(2027, 0, 1).toISOString(),
  });
});

test.each([undefined, "", "yesterday", "2026-1-1", "9999999-01-01"])(
  "%s is no day, and is left out",
  (day) => {
    expect(periodOf(day, day)).toEqual({});
  },
);

test("a link ends at its time", () => {
  const link = { url: "x", expiresAt: "2026-12-31T10:05:00Z" };
  const end = Date.parse(link.expiresAt);
  expect(isExpired(link, end - 1)).toBe(false);
  expect(isExpired(link, end)).toBe(true);
});
