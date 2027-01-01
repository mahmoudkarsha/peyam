import { DomainError } from "@/shared/errors/domain-error.js";
import { ErrorCode } from "@/shared/errors/generated/error-code.js";

/** No such file for this person. One that they may not see looks the same. */
export class FileNotFoundError extends DomainError {
  /** @param isDenied - It exists, and isn't theirs. Only the log gets to know. */
  constructor(id: string, isDenied = false) {
    super(ErrorCode.FILE_NOT_FOUND, `File ${id} does not exist.`, { isDenied });
  }
}

/** The content is larger than allowed. */
export class FileTooLargeError extends DomainError {
  constructor(maxBytes: number) {
    super(
      ErrorCode.FILE_TOO_LARGE,
      `A file has at most ${String(maxBytes)} bytes here.`,
    );
  }
}

/** A photo that is small as a file, and too large when it is opened. */
export class PhotoTooLargeError extends DomainError {
  constructor() {
    super(
      ErrorCode.FILE_TOO_LARGE,
      "A photo has at most 50 million pixels. Save it smaller.",
    );
  }
}

/** Not one of the types that can be sent, or no photo where one is needed. */
export class FileTypeNotSupportedError extends DomainError {
  constructor() {
    super(
      ErrorCode.FILE_TYPE_NOT_SUPPORTED,
      "This kind of file is not supported here.",
    );
  }
}

/** Too many files of this person wait for their check. */
export class FilePendingLimitReachedError extends DomainError {
  constructor(limit: number) {
    super(
      ErrorCode.FILE_PENDING_LIMIT_REACHED,
      `At most ${String(limit)} files can wait for their check.`,
    );
  }
}

/** Not checked yet, or rejected. */
export class FileNotReadyError extends DomainError {
  constructor(id: string) {
    super(ErrorCode.FILE_NOT_READY, `File ${id} is not ready.`);
  }
}

/** It can't be used for this: it is somebody else's, was rejected, is for something else, or doesn't exist. */
export class FileNotUsableError extends DomainError {
  constructor() {
    super(
      ErrorCode.FILE_NOT_USABLE,
      "There is no file of yours with this ID that can be used here.",
    );
  }
}

/** A browser can only save it. */
export class FileNotViewableError extends DomainError {
  constructor(id: string) {
    super(ErrorCode.FILE_NOT_VIEWABLE, `File ${id} can only be downloaded.`);
  }
}

/** A message, a person or a group uses it. */
export class FileInUseError extends DomainError {
  constructor(id: string) {
    super(ErrorCode.FILE_IN_USE, `File ${id} is used.`);
  }
}

/** The storage of the plan is full (PAY-PLAN-04). */
export class StorageFullError extends DomainError {
  constructor(private readonly maxBytes: number) {
    super(
      ErrorCode.PLAN_LIMIT_REACHED,
      "The organization has no room for this file.",
    );
  }

  override get extensions(): Readonly<Record<string, unknown>> {
    return { planLimit: { name: "STORAGE_BYTES", value: this.maxBytes } };
  }
}
