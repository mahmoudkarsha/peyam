import { expect, it } from "vitest";
import { largestInRequest } from "./file-limits.js";

const MIB = 1024 * 1024;

it.each([
  ["MESSAGE", 100, 20],
  ["MESSAGE", 3, 3],
  ["MEMBER_PICTURE", 100, 5],
  ["CONVERSATION_PICTURE", 100, 5],
  ["MEMBER_PICTURE", 2, 2],
] as const)(
  "%s in an organization with %i MiB has at most %i MiB",
  (purpose, ofOrganization, expected) => {
    expect(largestInRequest(purpose, ofOrganization * MIB)).toBe(
      expected * MIB,
    );
  },
);
