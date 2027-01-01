import { describe, expect, it } from "vitest";
import {
  exceededIn,
  isSmaller,
  limitsWith,
  type PlanLimits,
} from "./limits.js";
import { isCrossed, storageLevelOf } from "./storage-level.js";

const SMALL: PlanLimits = { members: 10, storageBytes: 100, recording: true };

it("has the limits that were agreed with a customer before those of the plan", () => {
  expect(limitsWith(SMALL, { members: null })).toEqual({
    ...SMALL,
    members: null,
  });
  expect(limitsWith(SMALL, {})).toEqual(SMALL);
});

it.each<[Partial<PlanLimits>, boolean]>([
  [{}, false],
  [{ members: 11, storageBytes: null }, false],
  [{ members: 9, storageBytes: null }, true],
  [{ storageBytes: 99 }, true],
  [{ recording: false }, true],
])("a plan with %j is smaller: %s", (more, smaller) => {
  expect(isSmaller(SMALL, { ...SMALL, ...more })).toBe(smaller);
});

it("is smaller than unlimited with any number", () => {
  expect(isSmaller({ ...SMALL, members: null }, SMALL)).toBe(true);
});

it("names the limit that is in the way, and being at it is fine", () => {
  expect(exceededIn(SMALL, { members: 10, storageBytes: 100 })).toBe(undefined);
  expect(exceededIn(SMALL, { members: 11, storageBytes: 101 })).toEqual({
    name: "MEMBERS",
    value: 10,
  });
  expect(exceededIn(SMALL, { members: 1, storageBytes: 101 })).toEqual({
    name: "STORAGE_BYTES",
    value: 100,
  });
});

describe("how full the storage is", () => {
  it.each<[number, number | null, string]>([
    [79, 100, "NORMAL"],
    [80, 100, "NEARLY_FULL"],
    [99, 100, "NEARLY_FULL"],
    [100, 100, "FULL"],
    [1e15, null, "NORMAL"],
  ])("%i of %s: %s", (used, limit, level) => {
    expect(storageLevelOf(used, limit)).toBe(level);
  });

  it("crosses a line only upwards", () => {
    expect(isCrossed("NORMAL", "NEARLY_FULL")).toBe(true);
    expect(isCrossed("NEARLY_FULL", "NEARLY_FULL")).toBe(false);
    expect(isCrossed("FULL", "NORMAL")).toBe(false);
  });
});
