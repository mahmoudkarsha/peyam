import { describe, expect, it } from "vitest";
import {
  emptyProof,
  isOutdated,
  isProof,
  passwordPage,
  proofOf,
} from "./sign-up-proof.js";

describe("the proof of a sign-up", () => {
  it("is for one account and one password", () => {
    const proof = proofOf("secret", "1", "hash");

    expect(isProof(proof, proof)).toBe(true);
    expect(isProof(proofOf("secret", "1", "other"), proof)).toBe(false);
    expect(isProof(proofOf("secret", "2", "hash"), proof)).toBe(false);
    expect(isProof(null, proof)).toBe(false);
  });

  it("looks like one that proves nothing", () => {
    expect(emptyProof()).toMatch(/^[0-9a-f]{64}$/);
    expect(proofOf("secret", "1", "hash")).toMatch(/^[0-9a-f]{64}$/);
  });

  it("knows a link that is older than the password", () => {
    const changed = new Date("2026-01-01T00:00:10.900Z");

    expect(isOutdated(new Date("2026-01-01T00:00:09Z"), changed)).toBe(true);
    expect(isOutdated(new Date("2026-01-01T00:00:10Z"), changed)).toBe(false);
  });
});

describe("the page where a password is chosen", () => {
  it.each([
    [undefined, "http://web.test/reset-password?"],
    ["/", "http://web.test/reset-password?"],
    ["https://evil.test/x", "http://web.test/reset-password?"],
    ["//evil.test/a/x", "http://web.test/reset-password?"],
    [
      "http://web.test/onboarding?step=1",
      "http://web.test/reset-password?redirect=%2Fonboarding%3Fstep%3D1&",
    ],
  ])("for %s is ours", (target, start) => {
    expect(passwordPage("http://web.test", target, "abc")).toBe(
      `${start}token=abc&confirm=1`,
    );
  });
});
