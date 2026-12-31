import type { RunningSettings } from "../running-settings.js";

/** Why the app refuses requests. */
export type OverloadReason = "memory" | "delay" | "open_requests";

/** What the app sees when it looks at itself. */
export interface Measured {
  memoryPercent: number;
  /** How late its own work started, at the worst moment since the last look. */
  delayMs: number;
  openRequests: number;
}

/** What changed with a look. */
export type OverloadChange =
  | { now: "refusing"; reason: OverloadReason }
  | { now: "accepting"; refusedRequests: number; durationSeconds: number };

const CALM_MS = 5000;
/** One late start can be one long calculation, which is over. Only the second in a row is load. */
const LATE_LOOKS = 2;

/** Decides when the app refuses, and when it accepts again. It knows only numbers: no clock, no log and no server. */
export class Overload {
  private readonly settings: RunningSettings;
  private refusingSince?: number | undefined;
  private calmSince?: number | undefined;
  private lateLooks = 0;
  private refused = 0;
  private refusedBefore = 0;

  constructor(settings: RunningSettings) {
    this.settings = settings;
  }

  get refusing(): boolean {
    return this.refusingSince !== undefined;
  }

  /** From here on the memory is too full. While the app refuses, that is the lower limit. */
  get memoryLimit(): number {
    return this.settings.overloadMemoryPercent - (this.refusing ? 10 : 0);
  }

  /** Begins to refuse when one more request would be too many. It doesn't wait for the next look. */
  lookAtRequests(
    openRequests: number,
    now: number,
  ): OverloadChange | undefined {
    if (this.refusing || openRequests < this.settings.overloadOpenRequests)
      return undefined;
    return this.begin("open_requests", now);
  }

  countRefused(): void {
    this.refused += 1;
  }

  /**
   * Takes what was measured, and returns what changes with it.
   *
   * @param now - In milliseconds, from any clock that only goes forward.
   */
  look(measured: Measured, now: number): OverloadChange | undefined {
    this.lateLooks =
      measured.delayMs > this.settings.overloadDelayMs ? this.lateLooks + 1 : 0;
    if (this.refusingSince !== undefined)
      return this.lookWhileRefusing(measured, now, this.refusingSince);
    const reason = this.reasonFor(measured);
    return reason === undefined ? undefined : this.begin(reason, now);
  }

  private begin(reason: OverloadReason, now: number): OverloadChange {
    this.refusingSince = now;
    this.calmSince = undefined;
    return { now: "refusing", reason };
  }

  private lookWhileRefusing(
    measured: Measured,
    now: number,
    since: number,
  ): OverloadChange | undefined {
    if (!this.isCalm(measured)) {
      this.calmSince = undefined;
      return undefined;
    }
    this.calmSince ??= now;
    if (now - this.calmSince < CALM_MS) return undefined;
    const refusedRequests = this.refused - this.refusedBefore;
    this.refusedBefore = this.refused;
    this.refusingSince = undefined;
    return {
      now: "accepting",
      refusedRequests,
      durationSeconds: Math.round((now - since) / 1000),
    };
  }

  private reasonFor({
    memoryPercent,
    openRequests,
  }: Measured): OverloadReason | undefined {
    if (memoryPercent > this.settings.overloadMemoryPercent) return "memory";
    if (this.lateLooks >= LATE_LOOKS) return "delay";
    return openRequests > this.settings.overloadOpenRequests
      ? "open_requests"
      : undefined;
  }

  private isCalm({ memoryPercent, delayMs, openRequests }: Measured): boolean {
    const { overloadDelayMs, overloadOpenRequests } = this.settings;
    return (
      memoryPercent < this.memoryLimit &&
      delayMs < overloadDelayMs / 5 &&
      openRequests < overloadOpenRequests * 0.75
    );
  }
}
