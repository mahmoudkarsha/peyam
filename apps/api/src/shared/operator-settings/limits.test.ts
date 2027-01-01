import { describe, expect, it } from "vitest";
import { LIMITS } from "./limits.js";

describe("the limits", () => {
  it.each(Object.entries(LIMITS))(
    "has a default for %s within its own borders",
    (_, { minimum, maximum, defaultValue }) => {
      expect(defaultValue).toBeGreaterThanOrEqual(minimum);
      expect(defaultValue).toBeLessThanOrEqual(maximum);
    },
  );
});
