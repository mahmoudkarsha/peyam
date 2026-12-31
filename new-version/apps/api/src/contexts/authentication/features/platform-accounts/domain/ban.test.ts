import { expect, it } from "vitest";
import { isBanned } from "./ban.js";

const NOW = new Date("2030-01-01T00:00:00Z");

it.each([
  ["for good", { banned: true }, true],
  ["until later", { banned: true, expiresAt: new Date("2031-01-01") }, true],
  ["until a moment ago", { banned: true, expiresAt: NOW }, false],
  ["never", { banned: false }, false],
])("somebody who is banned %s", (_, ban, expected) => {
  expect(isBanned(ban, NOW)).toBe(expected);
});
