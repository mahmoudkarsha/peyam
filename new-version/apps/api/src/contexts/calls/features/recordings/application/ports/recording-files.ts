/** What a link is for. */
export type RecordingUse = "PLAY" | "DOWNLOAD";

/** A link that stops working. Never stored or logged. */
export interface RecordingLink {
  readonly url: string;
  readonly expiresAt: Date;
}

/** The files of the recorder in the storage. */
export abstract class RecordingFiles {
  abstract exists(key: string): Promise<boolean>;
  /** Succeeds when it is already gone. */
  abstract delete(key: string): Promise<void>;
  abstract linkTo(
    key: string,
    use: RecordingUse,
    fileName: string,
  ): Promise<RecordingLink>;
}
