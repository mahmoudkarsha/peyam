import { Logger } from "@nestjs/common";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LiveSettings } from "./live-settings.js";
import type { StoredSettings } from "./stored-settings.js";

const stored = (addressRequestsPerMinute: number): StoredSettings => ({
  limits: { addressRequestsPerMinute },
  mail: null,
});

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("the settings that a process knows", () => {
  it("are looked at again after two seconds", async () => {
    let value = 1;
    const settings = await LiveSettings.start(async () =>
      Promise.resolve(stored(value)),
    );
    value = 2;

    await vi.advanceTimersByTimeAsync(1999);
    expect(settings.stored).toEqual(stored(1));
    await vi.advanceTimersByTimeAsync(1);

    expect(settings.stored).toEqual(stored(2));
    await settings.stop();
  });

  it("stay as last known while they can't be read, which is warned about once", async () => {
    const warn = vi.spyOn(Logger.prototype, "warn").mockReturnValue();
    const read = vi.fn<() => Promise<StoredSettings>>();
    read.mockResolvedValueOnce(stored(1)).mockRejectedValue(new Error("down"));
    const settings = await LiveSettings.start(read);

    await vi.advanceTimersByTimeAsync(6000);

    expect(read).toHaveBeenCalledTimes(4);
    expect(settings.stored).toEqual(stored(1));
    expect(warn).toHaveBeenCalledTimes(1);
    await settings.stop();
  });

  it("don't start when they can't be read at first", async () => {
    await expect(
      LiveSettings.start(async () => Promise.reject(new Error("down"))),
    ).rejects.toThrow("down");
  });
});

describe("looking at once", () => {
  it("reads again after a read that is running", async () => {
    const reads: ((found: StoredSettings) => void)[] = [];
    const read = vi.fn(
      async () =>
        new Promise<StoredSettings>((resolve) => {
          reads.push(resolve);
        }),
    );
    const started = LiveSettings.start(read);
    reads[0]?.(stored(1));
    const settings = await started;

    const running = settings.refresh();
    const after = settings.refresh();
    await vi.advanceTimersByTimeAsync(0);
    expect(read).toHaveBeenCalledTimes(2);
    reads[1]?.(stored(2));
    await vi.advanceTimersByTimeAsync(0);
    reads[2]?.(stored(3));
    await Promise.all([running, after]);

    expect(settings.stored).toEqual(stored(3));
    await settings.stop();
  });

  it("is the end of it once the process stops", async () => {
    const read = vi.fn(async () => Promise.resolve(stored(1)));
    const settings = await LiveSettings.start(read);

    await settings.stop();
    await vi.advanceTimersByTimeAsync(10_000);

    expect(read).toHaveBeenCalledTimes(1);
  });
});
