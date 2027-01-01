import { RecordingNotReadyError } from "./recording.errors.js";

/** `RECORDING` while the call goes on, and until the file is whole. */
export type RecordingStatus = "RECORDING" | "READY" | "FAILED";

/** Everything that is known about a recording. */
export interface RecordingState {
  readonly id: string;
  readonly organizationId: string;
  readonly callId: string;
  readonly conversationId: string;
  readonly conversationType: "DIRECT" | "GROUP";
  /** As it was when the call started. */
  readonly conversationName?: string | undefined;
  readonly video: boolean;
  readonly startedBy: string;
  /** Everybody who was in the call at any time. */
  readonly participantIds: readonly string[];
  readonly status: RecordingStatus;
  /** Where the file is. Never shown or logged. */
  readonly storageKey: string;
  /** What the recorder calls it. Never shown or logged. */
  readonly reference?: string | undefined;
  /** When the call started. */
  readonly startedAt: Date;
  /** When the recorder really began. */
  readonly beganAt?: Date | undefined;
  readonly endedAt?: Date | undefined;
  readonly contentType?: string | undefined;
  readonly sizeBytes?: number | undefined;
  readonly durationSeconds?: number | undefined;
}

/** What a recorder writes. */
export interface RecordedFile {
  readonly sizeBytes: number;
  readonly durationSeconds: number;
}

const CONTENT_TYPE = "video/mp4";
const DAY_MS = 24 * 60 * 60_000;

/** The recording of one call. */
export class Recording {
  private constructor(private current: RecordingState) {}

  /** Made before the recorder starts, so that no recorder runs of which nobody knows. */
  static prepare(
    values: Omit<
      RecordingState,
      | "status"
      | "reference"
      | "beganAt"
      | "endedAt"
      | "contentType"
      | "sizeBytes"
      | "durationSeconds"
    >,
  ): Recording {
    return new Recording({ ...values, status: "RECORDING" });
  }

  static restore(state: RecordingState): Recording {
    return new Recording(state);
  }

  get state(): RecordingState {
    return this.current;
  }

  /** Whether the recorder has nothing more to say about it. */
  get isSettled(): boolean {
    return this.current.status !== "RECORDING";
  }

  isMadeBy(reference: string): void {
    this.become({ reference });
  }

  has(participantIds: readonly string[]): void {
    this.become({ participantIds });
  }

  /** False when that was known. */
  begin(at: Date): boolean {
    if (this.isSettled || this.current.beganAt !== undefined) return false;
    this.become({ beganAt: at });
    return true;
  }

  finish({ sizeBytes, durationSeconds }: RecordedFile, at: Date): void {
    this.become({
      status: "READY",
      endedAt: at,
      contentType: CONTENT_TYPE,
      sizeBytes,
      durationSeconds,
    });
  }

  fail(at: Date): void {
    this.become({ status: "FAILED", endedAt: at });
  }

  /** @throws RecordingNotReadyError */
  refuseUnlessReady(): void {
    if (this.current.status !== "READY") throw new RecordingNotReadyError();
  }

  /** @throws RecordingNotReadyError while it is being made. */
  refuseWhileRunning(): void {
    if (!this.isSettled) throw new RecordingNotReadyError();
  }

  private become(values: Partial<RecordingState>): void {
    this.current = { ...this.current, ...values };
  }
}

/** When a recording is deleted by itself. Undefined when it is kept for ever, or isn't finished. */
export function expiryOf(
  { status, startedAt, endedAt }: RecordingState,
  retentionDays: number | null,
): Date | undefined {
  return retentionDays === null || status === "RECORDING"
    ? undefined
    : new Date((endedAt ?? startedAt).getTime() + retentionDays * DAY_MS);
}

/** The name of a downloaded file. It says when, and not who. */
export const fileNameOf = ({ startedAt }: RecordingState): string =>
  `recording-${startedAt.toISOString().slice(0, 16).replaceAll(/[T:]/g, "-")}.mp4`;
