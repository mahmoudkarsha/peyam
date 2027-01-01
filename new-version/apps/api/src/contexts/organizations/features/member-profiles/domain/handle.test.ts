import { describe, expect, it } from "vitest";
import { HANDLE } from "../../../shared/handle-format.js";
import { firstFree, handleOfAddress, keyOf } from "./handle.js";

describe("handleOfAddress", () => {
  it.each([
    ["mia@example.test", "mia"],
    ["Mia.Müller@example.test", "Mia.Müller"],
    ["mia+work@example.test", "miawork"],
    ["x@example.test", "userx"],
    ["+@example.test", "user"],
    [`${"a".repeat(40)}@example.test`, "a".repeat(24)],
  ])("makes %s to %s", (email, handle) => {
    expect(handleOfAddress(email)).toBe(handle);
    expect(HANDLE.test(handle)).toBe(true);
  });
});

describe("firstFree", () => {
  it.each([
    [[], "mia"],
    [["miriam"], "mia"],
    [["mia"], "mia2"],
    [["mia", "mia2", "mia4"], "mia3"],
  ])("with %j taken it is %s", (taken, handle) => {
    expect(firstFree("mia", new Set(taken))).toBe(handle);
  });

  it("takes upper and lower case as the same", () => {
    expect(firstFree("Mia", new Set(["mia"]))).toBe("Mia2");
    expect(keyOf("ŞÊRO")).toBe(keyOf("şêro"));
  });
});
