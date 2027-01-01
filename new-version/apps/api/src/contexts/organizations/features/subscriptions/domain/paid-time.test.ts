import { describe, expect, it } from "vitest";
import {
  accessOf,
  monthsAfter,
  paidPeriod,
  type PaidTime,
  readOnlyFrom,
  trialEnd,
} from "./paid-time.js";

const END = new Date("2027-03-31T10:00:00.000Z");
const SECOND = 1000;
const DAY = 24 * 60 * 60 * SECOND;
const after = (ms: number) => new Date(END.getTime() + ms);
const paid = (more: Partial<PaidTime> = {}): PaidTime => ({
  paidBy: "HAND",
  endsAt: END,
  isCancelled: false,
  ...more,
});

describe("what a customer may do", () => {
  it.each<[string, Partial<PaidTime>, number, string]>([
    ["in the last second that is paid", {}, 0, "FULL"],
    ["one second later", {}, SECOND, "REMINDER"],
    ["after 14 days", {}, 14 * DAY, "REMINDER"],
    ["after 14 days and a second", {}, 14 * DAY + SECOND, "READ_ONLY"],
    ["at the end of a trial", { paidBy: "TRIAL" }, 0, "FULL"],
    ["a second after a trial", { paidBy: "TRIAL" }, SECOND, "READ_ONLY"],
    ["cancelled, until the end", { isCancelled: true }, 0, "FULL"],
    ["cancelled, after it", { isCancelled: true }, SECOND, "READ_ONLY"],
  ])("%s", (_, more, ms, access) => {
    expect(accessOf(paid(more), after(ms))).toBe(access);
  });

  it("is told with the day from which it is read-only", () => {
    expect(readOnlyFrom(paid())).toEqual(after(14 * DAY));
    expect(readOnlyFrom(paid({ paidBy: "TRIAL" }))).toEqual(END);
    expect(trialEnd(END, 14)).toEqual(after(14 * DAY));
  });
});

describe("the time that a payment pays for", () => {
  const until = (from: Date) => monthsAfter(from, 1);

  it.each<[string, Partial<PaidTime>, number, "the end" | "now"]>([
    ["early: no day is lost", {}, -20 * DAY, "the end"],
    ["a little late: no day is won", {}, 14 * DAY, "the end"],
    ["when it was read-only", {}, 14 * DAY + SECOND, "now"],
    ["during a trial", { paidBy: "TRIAL" }, -3 * DAY, "now"],
    ["after it was cancelled", { isCancelled: true }, -3 * DAY, "now"],
  ])("%s", (_, more, ms, begins) => {
    const now = after(ms);
    const from = begins === "now" ? now : END;

    expect(paidPeriod(paid(more), 1, now)).toEqual({
      from,
      until: until(from),
    });
  });

  it.each([
    ["2027-01-31T10:00:00.000Z", 1, "2027-02-28T10:00:00.000Z"],
    ["2028-01-31T10:00:00.000Z", 1, "2028-02-29T10:00:00.000Z"],
    ["2027-11-30T10:00:00.000Z", 3, "2028-02-29T10:00:00.000Z"],
    ["2027-05-15T10:00:00.000Z", 12, "2028-05-15T10:00:00.000Z"],
  ])("from %s, %i months: %s", (from, months, to) => {
    expect(monthsAfter(new Date(from), months).toISOString()).toBe(to);
  });
});
