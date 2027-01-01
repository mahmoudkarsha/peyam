import { expect, it } from "vitest";
import { lineBefore, reminderDue } from "./reminders.js";

const END = new Date("2027-03-31T10:00:00.000Z");
const SECOND = 1000;
const before = (days: number, ms = 0) =>
  new Date(END.getTime() - days * 24 * 60 * 60 * SECOND + ms);

it.each<[number, number, number | undefined]>([
  [30, -SECOND, undefined],
  [30, 0, 30],
  [7, -SECOND, 30],
  [7, 0, 7],
  [0, 0, 7],
])("%i days before the end and %i ms: the line is %s", (days, ms, line) => {
  expect(lineBefore(END, before(days, ms))).toBe(line);
});

it("is sent once for each line, and not after the end", () => {
  expect(reminderDue(END, undefined, before(20))).toBe(30);
  expect(reminderDue(END, 30, before(20))).toBeUndefined();
  expect(reminderDue(END, 30, before(5))).toBe(7);
  expect(reminderDue(END, 7, before(1))).toBeUndefined();
  expect(reminderDue(END, undefined, before(0, SECOND))).toBeUndefined();
});

it("sends only the last one when the first was missed", () => {
  expect(reminderDue(END, undefined, before(3))).toBe(7);
});
