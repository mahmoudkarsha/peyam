/** Work that starts at fixed times. */
export interface Schedule {
  /** What it does: `delete-old-messages`. */
  readonly name: string;
  /** When, in UTC, as cron writes it: `0 3 * * *` is every night at three. */
  readonly pattern: string;
}

/** Starts work at fixed times, once for all copies of the app (ASYNC-RUN-01d). */
export abstract class Schedules {
  /** `work` can safely run twice: after a failure it is tried again. */
  abstract add(schedule: Schedule, work: () => Promise<void>): void;
}
