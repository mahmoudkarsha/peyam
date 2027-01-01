import type { RecorderReport } from "./recorder.js";

/** Something that happened in a room of ours. */
export type MediaEvent =
  | {
      readonly kind: "CONNECTED";
      readonly userId: string;
      readonly connection: string;
    }
  | {
      readonly kind: "DISCONNECTED";
      readonly userId: string;
      readonly connection: string;
      /** Whether they hung up themselves. */
      readonly onPurpose: boolean;
    }
  | {
      readonly kind: "SCREEN_STARTED" | "SCREEN_STOPPED";
      readonly userId: string;
      readonly track: string;
    }
  | { readonly kind: "ROOM_CLOSED" }
  | {
      readonly kind: "RECORDER";
      readonly reference: string;
      readonly report: RecorderReport;
    };

/** An event, and in which room it was. */
export interface ReceivedEvent {
  /** The same one when it is sent again. */
  readonly key: string;
  readonly room: string;
  /** Undefined for what nobody here needs. */
  readonly event: MediaEvent | undefined;
}

/** Reads what the media server sends. */
export abstract class MediaEvents {
  /**
   * @param body - Exactly as it came: the signature covers it.
   * @throws MediaServerUnavailableError when this server has no media server.
   * @throws MediaServerSignatureInvalidError
   * @throws ValidationFailedError when it is signed and no event.
   */
  abstract read(
    body: Buffer,
    authorization: string | undefined,
  ): Promise<ReceivedEvent>;
}
