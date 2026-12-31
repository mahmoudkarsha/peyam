import { Logger } from "@nestjs/common";
import { DomainError } from "../errors/domain-error.js";
import { ErrorCode } from "../errors/generated/error-code.js";

/** The storage doesn't answer, or refuses. What it said goes to the log, never into the answer. */
export class StorageUnavailableError extends DomainError {
  constructor(options?: ErrorOptions) {
    super(
      ErrorCode.FILE_STORAGE_UNAVAILABLE,
      "Files can't be stored or read at the moment. Try again later.",
      options,
    );
  }
}

/** For the `catch` of a call to the storage. A file that isn't there is a fault of ours, and stays what it is. */
export function unavailable(error: unknown): never {
  if ((error as Error).name === "NoSuchKey") throw error;
  new Logger("FileStorage").error({ err: error }, "the storage failed");
  throw new StorageUnavailableError({ cause: error });
}
