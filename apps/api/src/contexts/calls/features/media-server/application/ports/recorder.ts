import type { CallPlace } from "../../domain/room-name.js";

/** What the recorder says about a recording. */
export type RecorderReport =
  | { readonly state: "STARTING" | "RUNNING" }
  | { readonly state: "FAILED" }
  | {
      readonly state: "DONE";
      readonly sizeBytes: number;
      readonly durationSeconds: number;
    };

/** What to record, and where it goes. */
export interface RecordingOrder {
  readonly place: CallPlace;
  /** Begins with `recordings/`. Never logged. */
  readonly storageKey: string;
}

/**
 * The recorder of the media server. It writes into the storage itself, with a key of its own that we never send.
 *
 * @throws MediaServerUnavailableError from each of them, when it isn't there, has no place, or doesn't answer.
 */
export abstract class Recorder {
  /** Whether this server has one. */
  abstract readonly isThere: boolean;
  /** Returns its name for this recording. */
  abstract start(order: RecordingOrder): Promise<string>;
  /** Nothing happens when it has stopped already. */
  abstract stop(reference: string): Promise<void>;
  /**
   * Undefined when it doesn't know it (any more).
   *
   * @param going - The call, while it goes on. A recorder that died says nothing itself, but it isn't in the room with the people.
   */
  abstract ask(
    reference: string,
    going?: CallPlace,
  ): Promise<RecorderReport | undefined>;
}
