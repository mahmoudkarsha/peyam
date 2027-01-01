import { describe, expect, it } from "vitest";
import { canConfirm, noticeFor } from "./recording-notice.js";

const at = (minute: number) => new Date(Date.UTC(2027, 0, 1, 10, minute));
const ON = { recordingEnabled: true, changedAt: at(10) };
const OFF = { recordingEnabled: false, changedAt: at(10) };

describe("noticeFor", () => {
  it("has nothing to say when recording was never switched on", () => {
    expect(noticeFor({ recordingEnabled: false }, { joinedAt: at(0) })).toEqual(
      { status: "NONE", recordingEnabled: false },
    );
  });

  it.each([
    ["was there before it was switched on", ON, at(0), "PENDING"],
    ["joined while it was on", ON, at(20), "PENDING"],
    ["was there before it was switched off", OFF, at(0), "PENDING"],
    ["joined after it was switched off", OFF, at(20), "NONE"],
  ])("somebody who %s", (_, change, joinedAt, status) => {
    expect(noticeFor(change, { joinedAt }).status).toBe(status);
  });

  it("counts only the confirmation of this change", () => {
    const joinedAt = at(0);
    expect(noticeFor(ON, { joinedAt, confirmedAt: at(9) }).status).toBe(
      "PENDING",
    );
    expect(noticeFor(ON, { joinedAt, confirmedAt: at(10) })).toEqual({
      status: "CONFIRMED",
      ...ON,
    });
  });
});

describe("canConfirm", () => {
  it("is false for a change that hasn't happened", () => {
    expect(canConfirm(ON, at(10))).toBe(true);
    expect(canConfirm(ON, at(5))).toBe(true);
    expect(canConfirm(ON, at(11))).toBe(false);
    expect(canConfirm({ recordingEnabled: false }, at(1))).toBe(false);
  });
});
