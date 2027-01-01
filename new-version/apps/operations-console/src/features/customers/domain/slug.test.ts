import { describe, expect, it } from "vitest";
import { slugOf } from "./slug";

describe("the short name of an organization", () => {
  it.each([
    ["Sahel Trading", "sahel-trading"],
    ["  Çiya & Şêr!  ", "ciya-ser"],
    ["الساحل", ""],
  ])("of %j is %j", (name, slug) => {
    expect(slugOf(name)).toBe(slug);
  });
});
