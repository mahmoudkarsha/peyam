import { describe, expect, it } from "vitest";
import { temporaryPassword } from "./temporary-password";

describe("a temporary password", () => {
  it("is long enough for the API, and new every time", () => {
    const password = temporaryPassword();
    expect(password).toMatch(/^[a-zA-Z2-9]{4}(-[a-zA-Z2-9]{4}){3}$/);
    expect(password.length).toBeGreaterThanOrEqual(12);
    expect(temporaryPassword()).not.toBe(password);
  });
});
