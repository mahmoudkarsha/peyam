import type { DirectUploads } from "../direct-uploads.js";
import { newFileKey } from "../file-key.js";
import type { FileStorage } from "../file-storage.js";
import type { FileRecords, PendingFile, RejectReason } from "./file-records.js";
import type { FileScanner } from "./file-scanner.js";
import { hasType } from "./file-type.js";

/**
 * Checks one uploaded file, and makes it `READY` or `REJECTED` (DEP-FILE-10). A background job runs it.
 *
 * When something is down it throws, the file stays `PENDING`, and the job is tried again later. Running it twice, even
 * at the same time, is safe: each run checks a copy of its own, and only one of them can finish the row.
 */
export class CheckFile {
  private readonly records: FileRecords;
  private readonly storage: FileStorage;
  private readonly uploads: DirectUploads;
  private readonly scanner: FileScanner | undefined;

  /** @param scanner Undefined with `file-scan: none`. */
  constructor(records: FileRecords, storage: FileStorage, uploads: DirectUploads, scanner?: FileScanner) {
    this.records = records;
    this.storage = storage;
    this.uploads = uploads;
    this.scanner = scanner;
  }

  async run(id: string, organizationId?: string): Promise<void> {
    const file = await this.records.claim(id, newFileKey(organizationId));
    if (file === undefined) return;
    if (file.previousKey !== null) await this.storage.delete(file.previousKey);

    const problem = await this.problemOf(file);
    const isFinished = await this.records.finish(file.id, file.fileKey, problem ?? "READY");

    const isOwnCopy = file.uploadKey !== null;
    if (isFinished ? problem !== undefined : isOwnCopy) await this.storage.delete(file.fileKey);
    if (isFinished && file.uploadKey !== null) await this.uploads.delete(file.uploadKey);
  }

  private async problemOf(file: PendingFile): Promise<RejectReason | undefined> {
    if (file.uploadKey !== null && !(await this.uploads.accept(file.uploadKey, file.fileKey))) return "MISSING";
    const open = () => this.storage.get(file.fileKey);
    if (!(await hasType(file.contentType, open))) return "WRONG_TYPE";
    if (this.scanner === undefined) return undefined;
    const result = await this.scanner.scan(await open());
    return result.isClean ? undefined : "VIRUS";
  }
}
