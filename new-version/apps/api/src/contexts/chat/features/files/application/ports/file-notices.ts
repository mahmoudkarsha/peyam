import type { StoredFile } from "../../domain/file.js";

/** Tells people what happened to their files. Called after the transaction. It never fails: the file can be asked for at any time. */
export abstract class FileNotices {
  /** To all devices of who uploaded it: the file is `READY` or `REJECTED`. */
  abstract checked(file: StoredFile): Promise<void>;
}
