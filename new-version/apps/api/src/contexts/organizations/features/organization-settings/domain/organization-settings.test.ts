import { describe, expect, it } from "vitest";
import {
  changedIn,
  changedSettings,
  DEFAULT_SETTINGS,
  type SettingsChanges,
  type SettingsState,
} from "./organization-settings.js";
import {
  NoRecorderError,
  UploadLimitTooHighError,
} from "./organization-settings.errors.js";

const NOW = new Date("2027-01-01T10:00:00.000Z");
const LIMIT = 100 * 1024 * 1024;
const change = (
  changes: SettingsChanges,
  before: SettingsState = DEFAULT_SETTINGS,
  recordingAvailable = true,
) =>
  changedSettings(before, changes, {
    server: {
      groupCallsAvailable: true,
      recordingAvailable,
      maxUploadSizeBytes: LIMIT,
    },
    now: NOW,
  });

describe("changing the settings", () => {
  it("changes only what is sent, and `null` removes the time after which recordings go", () => {
    const before = { ...DEFAULT_SETTINGS, recordingRetentionDays: 30 };
    const after = change(
      { recordingRetentionDays: null, videoEnabled: false },
      before,
    );

    expect(after).toEqual({
      ...before,
      recordingRetentionDays: null,
      videoEnabled: false,
    });
  });

  it("names what really changes", () => {
    expect(
      changedIn(DEFAULT_SETTINGS, {
        callsEnabled: true,
        videoEnabled: false,
        singleDevice: undefined,
      }),
    ).toEqual(["videoEnabled"]);
  });

  it("refuses uploads that the server doesn't take", () => {
    expect(change({ maxUploadSizeBytes: LIMIT }).maxUploadSizeBytes).toBe(
      LIMIT,
    );
    expect(() => change({ maxUploadSizeBytes: LIMIT + 1 })).toThrow(
      UploadLimitTooHighError,
    );
  });
});

describe("switching recording", () => {
  const on = change({ recordingEnabled: true });

  it("remembers when, and again only when it is switched", () => {
    expect(on.recordingChangedAt).toEqual(NOW);
    expect(change({ recordingEnabled: true }, on)).toEqual(on);
    expect(change({ recordingEnabled: false }).recordingChangedAt).toBe(
      undefined,
    );
  });

  it("gives every change a time of its own, also in the same millisecond", () => {
    const off = change({ recordingEnabled: false }, on);

    expect(off.recordingChangedAt).toEqual(new Date(NOW.getTime() + 1));
  });

  it("is refused without a recorder, but switching off never is", () => {
    expect(() =>
      change({ recordingEnabled: true }, DEFAULT_SETTINGS, false),
    ).toThrow(NoRecorderError);
    expect(change({ recordingEnabled: false }, on, false)).toMatchObject({
      recordingEnabled: false,
    });
    expect(change({ recordingEnabled: true }, on, false)).toEqual(on);
  });
});
