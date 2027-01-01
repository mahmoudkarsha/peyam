/** What somebody did with a recording. */
export type AccessAction = "PLAY" | "DOWNLOAD" | "DELETE";

/** Who opened or deleted a recording, and when. */
export interface RecordingAccess {
  readonly id: string;
  readonly recordingId: string;
  readonly userId: string;
  readonly action: AccessAction;
  readonly createdAt: Date;
}

/** Which of them an owner wants to see. */
export interface AccessQuery {
  readonly recordingId?: string | undefined;
  readonly after?: readonly [createdAt: Date, id: string] | undefined;
  readonly limit: number;
}

/** The list stays when a recording is deleted. Every call is inside `runFor(organizationId, …)`. */
export abstract class RecordingAccessRepository {
  abstract add(organizationId: string, access: RecordingAccess): Promise<void>;
  /** The newest first. */
  abstract list(query: AccessQuery): Promise<RecordingAccess[]>;
  abstract hasPlayed(
    recordingId: string,
    userId: string,
    since: Date,
  ): Promise<boolean>;
}
