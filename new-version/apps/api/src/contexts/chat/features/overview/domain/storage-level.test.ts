import { expect, it } from "vitest";
import { storageLevelOf } from "./storage-level.js";

it.each([
  [79, 100, "NORMAL"],
  [80, 100, "NEARLY_FULL"],
  [99, 100, "NEARLY_FULL"],
  [100, 100, "FULL"],
  [130, 100, "FULL"],
  [0, 0, "FULL"],
  [1_000_000, undefined, "NORMAL"],
])("%s bytes of %s are %s", (used, limit, level) => {
  expect(storageLevelOf(used, limit)).toBe(level);
});
