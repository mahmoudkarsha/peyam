import { expect, it } from "vitest";
import { can } from "./user";

it("allows a visitor nothing", () => {
  expect(can(null, "conversation:read")).toBe(false);
});
