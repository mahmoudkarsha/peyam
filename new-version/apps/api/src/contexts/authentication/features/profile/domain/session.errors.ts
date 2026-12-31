import { DomainError } from "@/shared/errors/domain-error.js";
import { ErrorCode } from "@/shared/errors/generated/error-code.js";

/** It ended, or belongs to somebody else. */
export class SessionNotFoundError extends DomainError {
  constructor() {
    super(ErrorCode.SESSION_NOT_FOUND, "There is no such session.");
  }
}
