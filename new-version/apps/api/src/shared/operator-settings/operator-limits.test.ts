import { expect, it } from "vitest";
import { limitsOf } from "../../../test/support/stored-limits.js";
import type { LimitName } from "./limits.js";

it("is its default until one is stored, and follows what is stored", () => {
  const stored: Partial<Record<LimitName, number>> = {};
  const limits = limitsOf(stored);

  expect(limits.of("addressRequestsPerMinute")).toBe(600);
  stored.addressRequestsPerMinute = 300;

  expect(limits.of("addressRequestsPerMinute")).toBe(300);
});
