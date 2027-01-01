import { DomainError } from "@/shared/errors/domain-error.js";
import { ErrorCode } from "@/shared/errors/generated/error-code.js";

/** Somebody else in the organization has it. */
export class MemberHandleTakenError extends DomainError {
  constructor() {
    super(
      ErrorCode.MEMBER_HANDLE_TAKEN,
      "Somebody else in the organization has this handle.",
    );
  }
}

/** The picture isn't a file of this person for this purpose. */
export class PictureNotUsableError extends DomainError {
  constructor() {
    super(
      ErrorCode.FILE_NOT_USABLE,
      "There is no file of yours with this ID that can be a picture.",
    );
  }
}
