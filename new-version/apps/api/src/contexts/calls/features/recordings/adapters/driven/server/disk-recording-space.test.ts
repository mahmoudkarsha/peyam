import { expect, it } from "vitest";
import { isFull } from "../../../domain/recording-space.js";
import { usedPercentOf } from "./disk-recording-space.js";

it.each([
  // Ext4 keeps 5 of 100 blocks for root: df says 90 of 95.
  [{ blocks: 100, bfree: 10, bavail: 5 }, 95],
  [{ blocks: 100, bfree: 100, bavail: 95 }, 0],
  [{ blocks: 1000, bfree: 109, bavail: 109 }, 90],
  [{ blocks: 0, bfree: 0, bavail: 0 }, 0],
])("counts %j as df does", (blocks, percent) => {
  expect(usedPercentOf(blocks)).toBe(percent);
});

it("is full from the limit on", () => {
  expect(isFull({ usedPercent: 89, urgentPercent: 90 })).toBe(false);
  expect(isFull({ usedPercent: 90, urgentPercent: 90 })).toBe(true);
});
