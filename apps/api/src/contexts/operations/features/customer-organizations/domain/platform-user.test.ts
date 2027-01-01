import { expect, it } from "vitest";
import { assertMayBan } from "./platform-user.js";

it("lets nobody ban themselves", () => {
  expect(() => {
    assertMayBan("a", "a");
  }).toThrow(expect.objectContaining({ code: "PLATFORM_USER_SELF_BAN" }));
  expect(() => {
    assertMayBan("a", "b");
  }).not.toThrow();
});
