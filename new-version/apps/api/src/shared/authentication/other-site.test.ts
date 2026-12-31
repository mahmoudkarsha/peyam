import { describe, expect, it } from "vitest";
import { mayComeFromAnotherSite } from "./other-site.js";

const OURS = ["https://app.example.com", "https://operations.example.com"];

describe("mayComeFromAnotherSite", () => {
  it.each(OURS)("lets %s change something", (origin) => {
    expect(mayComeFromAnotherSite("POST", new Headers({ origin }), OURS)).toBe(
      false,
    );
  });

  it.each([new Headers({ origin: "https://bad.example" }), new Headers()])(
    "refuses a change from another website, or from nowhere",
    (headers) => {
      expect(mayComeFromAnotherSite("DELETE", headers, OURS)).toBe(true);
    },
  );

  it("lets everybody read, and a program without a cookie change something", () => {
    const authorization = "Bearer x";
    expect(mayComeFromAnotherSite("GET", new Headers(), OURS)).toBe(false);
    expect(
      mayComeFromAnotherSite("POST", new Headers({ authorization }), OURS),
    ).toBe(false);
  });
});
