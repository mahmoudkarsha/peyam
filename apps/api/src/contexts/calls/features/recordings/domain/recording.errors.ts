import { DomainError } from "@/shared/errors/domain-error.js";
import { ErrorCode } from "@/shared/errors/generated/error-code.js";

/** There is none in this organization, or it was deleted. */
export class RecordingNotFoundError extends DomainError {
  constructor() {
    super(ErrorCode.RECORDING_NOT_FOUND, "There is no such recording.");
  }
}

/** It is still being made, or it failed. */
export class RecordingNotReadyError extends DomainError {
  constructor() {
    super(ErrorCode.RECORDING_NOT_READY, "This recording isn't ready.");
  }
}

/** The server has no recorder, or it didn't start. The call must be recorded, so it can't be held. */
export class RecordingUnavailableError extends DomainError {
  constructor(options?: ErrorOptions) {
    super(
      ErrorCode.RECORDING_UNAVAILABLE,
      "This call must be recorded, and that isn't possible right now.",
      options,
    );
  }
}

/** The disk of the server is too full. The answer has no numbers: the log has them. */
export class RecordingSpaceFullError extends DomainError {
  constructor() {
    super(
      ErrorCode.RECORDING_SPACE_FULL,
      "This call must be recorded, and there is no room for it.",
    );
  }
}
