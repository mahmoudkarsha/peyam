import { DomainError } from "./domain-error.js";
import { ErrorCode } from "./generated/error-code.js";

/** Why a field is wrong. The same eight in every project (API-ERR-03). */
export type FieldErrorCode =
  | "REQUIRED"
  | "WRONG_FORMAT"
  | "TOO_SHORT"
  | "TOO_LONG"
  | "TOO_SMALL"
  | "TOO_LARGE"
  | "NOT_ALLOWED"
  | "UNKNOWN_FIELD";

/** One wrong field: `{ field: "price.amount", code: "TOO_SMALL" }`. */
export interface FieldError {
  field: string;
  code: FieldErrorCode;
}

/** The request is malformed, or a field of it is wrong. */
export class ValidationFailedError extends DomainError {
  readonly errors: readonly FieldError[];

  constructor(errors: readonly FieldError[]) {
    super(ErrorCode.VALIDATION_FAILED, "The request is not valid.");
    this.errors = errors;
  }

  override get extensions(): Readonly<Record<string, unknown>> {
    return { errors: this.errors };
  }
}

/** Somebody else changed the same thing at the same moment (DATA-SCH-07). */
export class ConcurrentChangeError extends DomainError {
  constructor(options?: ErrorOptions) {
    super(
      ErrorCode.CONCURRENT_CHANGE,
      "It was changed at the same moment. Load it again.",
      options,
    );
  }
}

/** Too often. The answer says how long to wait (SEC-HTTP-07c). A limit with a code of its own extends this class. */
export class RateLimitedError extends DomainError {
  constructor(readonly waitSeconds: number) {
    super(ErrorCode.RATE_LIMITED, "Too many requests. Try again later.");
  }
}

/** Somebody without a login, or with one that doesn't count any more. */
export class UnauthenticatedError extends DomainError {
  constructor() {
    super(ErrorCode.UNAUTHENTICATED, "Log in first.");
  }
}

/** Somebody who is known, and may not do this. */
export class ForbiddenError extends DomainError {
  constructor() {
    super(ErrorCode.FORBIDDEN, "You may not do this.", { isDenied: true });
  }
}

/** A person who chose no organization, or isn't in it any more (AUTHZ-CUST-03e). */
export class NoOrganizationError extends DomainError {
  constructor() {
    super(ErrorCode.NO_ORGANIZATION, "Choose an organization first.");
  }
}
