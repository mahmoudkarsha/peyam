import { DomainError } from "@/shared/errors/domain-error.js";
import { ErrorCode } from "@/shared/errors/generated/error-code.js";

/** The ticket opens nothing: unknown, used, too old, or of a login that has ended since. The answer doesn't say which. */
export class LiveTicketInvalidError extends DomainError {
  constructor() {
    super(ErrorCode.LIVE_TICKET_INVALID, "Get a new ticket.");
  }
}

/** The connection comes from a website that isn't ours (API-LIVE-01b). */
export class LiveOriginNotAllowedError extends DomainError {
  constructor() {
    super(ErrorCode.LIVE_ORIGIN_NOT_ALLOWED, "This website may not connect.", {
      isDenied: true,
    });
  }
}

/** Too many places are open, of the person or of the whole organization. */
export class LiveConnectionLimitReachedError extends DomainError {
  constructor() {
    super(
      ErrorCode.LIVE_CONNECTION_LIMIT_REACHED,
      "Too many live connections are open.",
    );
  }
}

/** The app stops, has too much to do, or can't reach Redis. */
export class LiveUnavailableError extends DomainError {
  constructor(options?: ErrorOptions) {
    super(
      ErrorCode.OVERLOADED,
      "The live connection isn't available at the moment. Try again.",
      options,
    );
  }
}
