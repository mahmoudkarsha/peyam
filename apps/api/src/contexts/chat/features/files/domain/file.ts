import type { PhotoSize } from "@/shared/file-storage/photos/clean-photo.js";
import {
  FileInUseError,
  FileNotReadyError,
  FileNotUsableError,
} from "./file.errors.js";

/** Where a file is in its life. */
export type FileStatus = "PENDING" | "READY" | "REJECTED";
/** What a file is for. */
export type FilePurpose = "MESSAGE" | "MEMBER_PICTURE" | "CONVERSATION_PICTURE";
/** Why a check refused a file. */
export type RejectReason = "MISSING" | "WRONG_TYPE" | "UNREADABLE" | "VIRUS";

/** A photo in one of its sizes. */
export interface Picture {
  readonly size: PhotoSize;
  readonly fileKey: string;
  readonly sizeBytes: number;
}

/** Everything that is known about a file. */
export interface FileState {
  readonly id: string;
  readonly organizationId: string;
  readonly uploadedBy: string;
  readonly purpose: FilePurpose;
  readonly status: FileStatus;
  readonly name: string;
  readonly contentType: string;
  /** What people see: for a photo, its largest size. */
  readonly sizeBytes: number;
  /** What counts for the storage of the organization: all sizes of a photo together, and 0 for a rejected file. */
  readonly storedBytes: number;
  /** Where the checked content is. Missing for a photo, a direct upload that isn't copied yet, and a rejected file. */
  readonly fileKey?: string | undefined;
  /** Where a direct upload arrives. */
  readonly uploadKey?: string | undefined;
  /** Only of a photo. */
  readonly pictures: readonly Picture[];
  readonly rejectReason?: RejectReason | undefined;
  /** The content has arrived, so it can be checked. */
  readonly uploadedAt?: Date | undefined;
  /** Since when a `READY` file is used by nothing. Missing while something uses it. */
  readonly unusedSince?: Date | undefined;
  /** How often the check couldn't run. */
  readonly checkAttempts: number;
  readonly createdAt: Date;
}

/** What is said about a file when its room is taken. */
export type NewFile = Omit<
  FileState,
  "status" | "createdAt" | "pictures" | "checkAttempts" | "storedBytes"
> & { readonly pictures?: readonly Picture[] };

/** An uploaded file. It can be used only once it was checked (DEP-FILE-09). */
export class StoredFile {
  private constructor(private current: FileState) {}

  /** A file whose room is taken and whose content isn't checked yet. */
  static reserve({ pictures = [], ...values }: NewFile, at: Date): StoredFile {
    const ofPictures = pictures.reduce(
      (sum, { sizeBytes }) => sum + sizeBytes,
      0,
    );
    return new StoredFile({
      ...values,
      pictures,
      storedBytes: pictures.length > 0 ? ofPictures : values.sizeBytes,
      status: "PENDING",
      checkAttempts: 0,
      createdAt: at,
    });
  }

  static restore(state: FileState): StoredFile {
    return new StoredFile(state);
  }

  get state(): FileState {
    return this.current;
  }

  get id(): string {
    return this.current.id;
  }

  isOf(userId: string): boolean {
    return this.current.uploadedBy === userId;
  }

  /** The content is all there. A second time changes nothing, and returns false. */
  arrive(at: Date): boolean {
    const { status, uploadedAt } = this.current;
    if (status !== "PENDING" || uploadedAt !== undefined) return false;
    this.current = { ...this.current, uploadedAt: at };
    return true;
  }

  /** The next check copies the upload here, where no link leads to. */
  copyTo(fileKey: string): void {
    this.current = { ...this.current, fileKey };
  }

  /** @param contentType - What the content is, when that wasn't known before. */
  accept(at: Date, contentType = this.current.contentType): void {
    this.current = {
      ...this.current,
      status: "READY",
      contentType,
      uploadedAt: this.current.uploadedAt ?? at,
      unusedSince: at,
      uploadKey: undefined,
    };
  }

  reject(reason: RejectReason): void {
    this.current = {
      ...this.current,
      status: "REJECTED",
      rejectReason: reason,
      storedBytes: 0,
      fileKey: undefined,
      uploadKey: undefined,
    };
  }

  get isUsed(): boolean {
    const { status, unusedSince } = this.current;
    return status === "READY" && unusedSince === undefined;
  }

  /** From now on something uses it. */
  use(): void {
    this.current = { ...this.current, unusedSince: undefined };
  }

  /**
   * Whether this person can use it for this (rule 8).
   *
   * @throws FileNotReadyError while it is checked.
   * @throws FileNotUsableError when it is somebody else's, has another purpose, or was rejected.
   */
  assertUsable(userId: string, purpose: FilePurpose): void {
    const { status, id } = this.current;
    if (!this.isOf(userId) || this.current.purpose !== purpose)
      throw new FileNotUsableError();
    if (status === "REJECTED") throw new FileNotUsableError();
    if (status === "PENDING") throw new FileNotReadyError(id);
  }

  /** @throws FileNotReadyError unless it was checked and accepted (DEP-FILE-09b). */
  assertReady(): void {
    if (this.current.status !== "READY")
      throw new FileNotReadyError(this.current.id);
  }

  /** @throws FileInUseError when something uses it. */
  assertUnused(): void {
    if (this.isUsed) throw new FileInUseError(this.current.id);
  }

  /** Where its content is: for a photo in this size, and the largest one without it. */
  keyOf(size: PhotoSize = "LARGE"): string {
    const { pictures, fileKey, id } = this.current;
    const key = pictures.find((each) => each.size === size)?.fileKey ?? fileKey;
    if (key === undefined) throw new Error(`File ${id} has no content`);
    return key;
  }
}
