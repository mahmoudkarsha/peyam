import { describe, expect, it } from "vitest";
import { matchingPeople } from "./conversation";

const PEOPLE = [
  { name: "Dilan Azad", handle: "dilan" },
  { name: "Rojda Aram" },
  { name: "Baran", handle: "wheat" },
];

describe("filtering people", () => {
  it.each([
    ["", 3],
    ["azad", 1],
    ["@whe", 1],
    ["A", 3],
    ["nobody", 0],
  ])("finds %j", (query, count) => {
    expect(matchingPeople(PEOPLE, query)).toHaveLength(count);
  });
});
