import { DomainError } from "@/shared/errors/domain-error.js";
import { ErrorCode } from "@/shared/errors/generated/error-code.js";

/** There is no note with this ID in this organization. A real feature has a code of its own, such as `NOTE_NOT_FOUND`. */
export class NoteNotFoundError extends DomainError {
  constructor(id: string) {
    super(ErrorCode.NOT_FOUND, `Note ${id} does not exist.`);
  }
}

/** A note is shared once. */
export class NoteAlreadySharedError extends DomainError {
  constructor(id: string) {
    super(ErrorCode.CONCURRENT_CHANGE, `Note ${id} was shared already.`);
  }
}
