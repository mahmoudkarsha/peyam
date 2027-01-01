/** What the client said about the file before it got a link. The link works for exactly this. */
export interface AnnouncedFile {
  contentType: string;
  /** Checked against the limit before the link is made (DEP-FILE-11b). */
  sizeBytes: number;
}

/**
 * Lets a client send a large file straight to the storage, without passing through the app (DEP-FILE-11).
 *
 * The file arrives under a key of its own (`newUploadKey`). The client's link keeps working for some minutes, so it
 * could replace the file after it was checked. That is why {@link accept} comes first: it copies the file to a key
 * that nobody else can write to, and only that copy is checked and used.
 */
export abstract class DirectUploads {
  /** A link for one `PUT` with exactly this type and size. */
  abstract uploadUrl(uploadKey: string, file: AnnouncedFile): Promise<string>;
  /** Copies the upload to `fileKey`. False when nothing was uploaded. */
  abstract accept(uploadKey: string, fileKey: string): Promise<boolean>;
  /** Succeeds when the upload is already gone. */
  abstract delete(uploadKey: string): Promise<void>;
  /** Deletes uploads that are older than this, for the daily clean-up (DEP-FILE-12). Returns how many. */
  abstract deleteBefore(time: Date): Promise<number>;
}
