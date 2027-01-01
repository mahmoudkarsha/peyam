import { describe, expect, it } from "vitest";
import { limitChanges } from "./platform-limits.js";

const problems = (...errors: object[]): unknown =>
  expect.objectContaining({ code: "VALIDATION_FAILED", errors });

describe("changes of limits", () => {
  it("are only those that make a difference", () => {
    const stored = { addressRequestsPerMinute: 900 };

    expect(limitChanges({ addressRequestsPerMinute: 900 }, stored)).toEqual([]);
    expect(limitChanges({ addressRequestsPerMinute: null }, {})).toEqual([]);
    expect(limitChanges({ addressRequestsPerMinute: null }, stored)).toEqual([
      { name: "addressRequestsPerMinute", to: null },
    ]);
    expect(limitChanges({ addressRequestsPerMinute: 700 }, stored)).toEqual([
      { name: "addressRequestsPerMinute", to: 700 },
    ]);
  });

  it.each([
    [99, "TOO_SMALL"],
    [100_001, "TOO_LARGE"],
  ])("are refused outside of their range, with the name: %i", (value, code) => {
    expect(() => limitChanges({ addressRequestsPerMinute: value }, {})).toThrow(
      problems({ field: "addressRequestsPerMinute", code }),
    );
  });

  it.each([100, 100_000])("can be at the end of the range: %i", (value) => {
    expect(limitChanges({ addressRequestsPerMinute: value }, {})).toHaveLength(
      1,
    );
  });
});
