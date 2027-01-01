import { expect, it } from "vitest";
import { erasedFromIfDeleted } from "./erasing";

it("is 30 days after the deletion", () => {
  expect(erasedFromIfDeleted(new Date("2027-01-01T12:00:00Z"))).toBe(
    "2027-01-31T12:00:00.000Z",
  );
});
