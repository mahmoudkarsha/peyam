import { expect, it } from "vitest";
import { lowestOfOthers, type Progress } from "./lowest-of-others.js";

const progress = (
  userId: string,
  deliveredNumber: number,
  readNumber: number,
): Progress => ({ userId, deliveredNumber, readNumber });
const of = (members: readonly Progress[], userId: string) => {
  const found = lowestOfOthers(members, 9).find(({ userIds }) =>
    userIds.includes(userId),
  );
  return [found?.deliveredToAllNumber, found?.readByAllNumber];
};

it("doesn't count what somebody has themselves", () => {
  const members = [
    progress("a", 9, 9),
    progress("b", 7, 2),
    progress("c", 5, 4),
  ];

  expect(of(members, "a")).toEqual([5, 2]);
  expect(of(members, "b")).toEqual([5, 4]);
  expect(of(members, "c")).toEqual([7, 2]);
});

it("is the same for two who are equally far behind", () => {
  const members = [progress("a", 3, 3), progress("b", 3, 3)];

  expect(lowestOfOthers(members, 9)).toEqual([
    { userIds: ["a", "b"], deliveredToAllNumber: 3, readByAllNumber: 3 },
  ]);
});

it("waits for nobody when somebody is alone", () => {
  expect(of([progress("a", 3, 3)], "a")).toEqual([9, 9]);
});
