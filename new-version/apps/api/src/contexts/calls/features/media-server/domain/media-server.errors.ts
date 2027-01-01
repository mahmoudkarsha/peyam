import { DomainError } from "@/shared/errors/domain-error.js";
import { ErrorCode } from "@/shared/errors/generated/error-code.js";

/** The server has no media server, or it doesn't answer. */
export class MediaServerUnavailableError extends DomainError {
  constructor(options?: ErrorOptions) {
    super(
      ErrorCode.MEDIA_SERVER_UNAVAILABLE,
      "The media server isn't available at the moment.",
      options,
    );
  }
}

/** The event doesn't come from our media server, or was changed on the way. */
export class MediaServerSignatureInvalidError extends DomainError {
  constructor() {
    super(
      ErrorCode.MEDIA_SERVER_SIGNATURE_INVALID,
      "The signature is missing or wrong.",
    );
  }
}
