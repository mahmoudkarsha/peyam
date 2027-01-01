import { expect, it } from "vitest";
import { stateOf } from "./state";

it.each([
  ["FULL", "TRIAL", "TRIAL"],
  ["FULL", "HAND", "PAID"],
  ["REMINDER", "HAND", "NOTICE"],
  ["READ_ONLY", "TRIAL", "READ_ONLY"],
] as const)("with %s and paid by %s it is %s", (access, paidBy, state) => {
  expect(stateOf({ access, paidBy })).toBe(state);
});
