import { describe, expect, it } from "vitest";
import { ageOf } from "./age";

describe("how long ago a day was", () => {
  const now = new Date(2026, 11, 10, 12);

  it.each([
    ["today", new Date(2026, 11, 10, 0, 1)],
    ["thisWeek", new Date(2026, 11, 9, 23, 59)],
    ["thisWeek", new Date(2026, 11, 4, 0, 0)],
    // A week ago has the name of today: its date is shown.
    ["older", new Date(2026, 11, 3, 23, 59)],
    ["older", new Date(2026, 11, 11, 1)],
  ] as const)("is %s", (age, moment) => {
    expect(ageOf(moment, now)).toBe(age);
  });
});
