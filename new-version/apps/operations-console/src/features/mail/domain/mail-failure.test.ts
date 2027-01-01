import { describe, expect, it } from "vitest";
import { reasonIn } from "./mail-failure";

describe("why a test email failed", () => {
  it("is read from the problem, and unknown reasons are left out", () => {
    expect(reasonIn({ reason: "TIMEOUT" })).toBe("TIMEOUT");
    expect(reasonIn({ reason: "NEW_ONE" })).toBeUndefined();
    expect(reasonIn(undefined)).toBeUndefined();
  });
});
