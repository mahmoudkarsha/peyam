import { describe, expect, it } from "vitest";
import { riskOf, toBytes, toMegabytes } from "./settings-rules";
import { storagePercent } from "./storage";

const off = { recordingEnabled: false, recordingRetentionDays: null };
const on = { recordingEnabled: true, recordingRetentionDays: 30 };

describe("the settings of an organization", () => {
  it("asks before recording is switched on, and before recordings are deleted sooner", () => {
    expect(riskOf(off, { ...off, recordingEnabled: true })).toBe("on");
    expect(riskOf(on, { ...on, recordingRetentionDays: 7 })).toBe("shorter");
    expect(riskOf(off, { ...off, recordingRetentionDays: 9 })).toBe("shorter");
  });

  it("doesn't ask when nothing is lost and nobody new is recorded", () => {
    expect(riskOf(on, { ...on, recordingEnabled: false })).toBeUndefined();
    expect(riskOf(on, { ...on, recordingRetentionDays: null })).toBeUndefined();
  });

  it("counts uploads in megabytes of 1024 * 1024 bytes", () => {
    expect(toMegabytes(toBytes(200))).toBe(200);
  });

  it("says how full the plan's storage is, when there is a limit", () => {
    expect(storagePercent(50, 200)).toBe(25);
    expect(storagePercent(300, 200)).toBe(100);
    expect(storagePercent(1, undefined)).toBeUndefined();
  });
});
