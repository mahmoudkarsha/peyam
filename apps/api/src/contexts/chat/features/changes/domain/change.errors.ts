import { DomainError } from "@/shared/errors/domain-error.js";
import { ErrorCode } from "@/shared/errors/generated/error-code.js";

/** What was removed since is forgotten by now. The app loads its conversations again. */
export class ChangesCursorExpiredError extends DomainError {
  constructor() {
    super(
      ErrorCode.CHANGES_CURSOR_EXPIRED,
      "The cursor is too old. Load the conversations again.",
    );
  }
}
