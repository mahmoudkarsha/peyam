/** Why a file was rejected. The user sees a text for it, never the scanner's own words. */
export type RejectReason = "MISSING" | "WRONG_TYPE" | "VIRUS";

export type FileStatus = "PENDING" | "READY" | "REJECTED";

/** A file that still has to be checked. */
export interface PendingFile {
  id: string;
  /** Where a direct upload arrived. Null when the app itself stored the file. */
  uploadKey: string | null;
  fileKey: string;
  /** The key that an earlier check, which didn't finish, gave to this upload. */
  previousKey: string | null;
  contentType: string;
}

/** The rows in the table `files`. The two statements are in the guide: choices/storage/uploads.md. */
export abstract class FileRecords {
  /**
   * Finds a pending file. A direct upload gets `newKey` as its key first, so the row always says where the file is.
   * Undefined when the file is no longer pending.
   */
  abstract claim(id: string, newKey: string): Promise<PendingFile | undefined>;
  /**
   * Saves the outcome, only while the file is still pending and still has this key.
   * False when another check was faster.
   */
  abstract finish(id: string, fileKey: string, outcome: RejectReason | "READY"): Promise<boolean>;
}
