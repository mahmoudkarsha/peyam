import { expect, it } from "vitest";
import { isLocale, localeOfHeader } from "./locale.js";

it.each([
  ["tr-TR,tr;q=0.9,en;q=0.8", "tr"],
  ["de-DE,de;q=0.9,ar;q=0.5", "ar"],
  ["en;q=0.3, ku;q=0.7", "ku"],
  ["kmr-TR", "ku"],
  ["tr;q=0, ar", "ar"],
  ["de", "en"],
  ["*", "en"],
  ["", "en"],
  [undefined, "en"],
])("%s asks for %s", (header, locale) => {
  expect(localeOfHeader(header)).toBe(locale);
});

it("knows only the four languages", () => {
  expect(isLocale("ku")).toBe(true);
  expect(isLocale("de")).toBe(false);
  expect(isLocale(undefined)).toBe(false);
});
