import type { Recording, RecordingStatus } from "../../domain/recording.js";

/** What an owner wants to see. */
export interface RecordingQuery {
  readonly startedFrom?: Date | undefined;
  readonly startedBefore?: Date | undefined;
  readonly conversationId?: string | undefined;
  readonly userId?: string | undefined;
  readonly status?: RecordingStatus | undefined;
  /** The last one of the page before. */
  readonly after?: readonly [startedAt: Date, id: string] | undefined;
  readonly limit: number;
}

/** What an organization has, in two numbers. */
export interface RecordingNumbers {
  readonly count: number;
  readonly sizeBytes: number;
}

/** Keeps what is known of recordings. Every call is inside `runFor(organizationId, …)`, and deleted ones aren't found. */
export abstract class RecordingRepository {
  abstract add(recording: Recording): Promise<void>;
  /** The newest first. */
  abstract list(query: RecordingQuery): Promise<Recording[]>;
  abstract find(id: string): Promise<Recording | undefined>;
  /** Nobody else changes it until the transaction ends. */
  abstract lock(id: string): Promise<Recording | undefined>;
  abstract lockOfCall(callId: string): Promise<Recording | undefined>;
  abstract save(recording: Recording): Promise<void>;
  /**
   * From now on nobody finds it. `remove` takes the row away when the file is gone.
   *
   * @returns Its size, or 0 when there was no whole file, or when it was hidden already.
   */
  abstract hide(id: string): Promise<number>;
  /** Where the file of a hidden one is. */
  abstract keyOfHidden(id: string): Promise<string | undefined>;
  abstract remove(id: string): Promise<void>;
  /** Those that ended before, and aren't being made. */
  abstract endedBefore(time: Date, limit: number): Promise<string[]>;
  /** Any of them, also hidden ones, for the removal of an organization. Without those that the recorder still writes. */
  abstract anyWritten(
    limit: number,
  ): Promise<{ id: string; storageKey: string }[]>;
  abstract isAnyLeft(): Promise<boolean>;
  abstract numbers(): Promise<RecordingNumbers>;
}
