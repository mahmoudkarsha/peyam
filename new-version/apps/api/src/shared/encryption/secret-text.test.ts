import { inspect } from "node:util";
import { expect, it } from "vitest";
import { SecretText } from "./secret-text.js";

it("shows its value only when asked for it", () => {
  const key = new SecretText("sk_test_fake");

  expect(key.reveal()).toBe("sk_test_fake");
  expect([String(key), JSON.stringify({ key }), inspect({ key })]).toEqual([
    "[hidden]",
    '{"key":"[hidden]"}',
    "{ key: [hidden] }",
  ]);
});
