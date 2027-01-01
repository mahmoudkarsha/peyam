import { describe, expect, it } from "vitest";
import { nextPage } from "./next-page";

describe("nextPage", () => {
  it("is the page that asked for the login", () => {
    expect(nextPage("/orders?status=OPEN")).toBe("/orders?status=OPEN");
  });

  it.each([
    null,
    "",
    "https://evil.test",
    "//evil.test",
    "/\\evil.test",
    "/\t/evil.test",
    "/\n/evil.test",
  ])("is the start page instead of %j", (wanted) => {
    expect(nextPage(wanted)).toBe("/");
  });
});
