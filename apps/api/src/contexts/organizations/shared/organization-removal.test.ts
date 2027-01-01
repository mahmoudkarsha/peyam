import { describe, expect, it } from "vitest";
import { removalDateOf, removalDayOf } from "./organization-removal.js";

const removed = (deletedAt: string) =>
  removalDateOf(new Date(deletedAt)).toISOString();

describe("when the data of an organization goes", () => {
  it("is 30 days after the deletion", () => {
    expect(removed("2026-12-26T10:15:00.000Z")).toBe(
      "2027-01-25T10:15:00.000Z",
    );
    expect(removalDayOf(new Date("2026-12-26T10:15:00Z"))).toBe("2027-01-25");
  });
});
