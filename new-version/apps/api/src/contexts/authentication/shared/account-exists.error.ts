import { DomainError } from "@/shared/errors/domain-error.js";
import { ErrorCode } from "@/shared/errors/generated/error-code.js";

/** The address has an account already: only addresses without one can be invited to make one, or get a new one. */
export class AccountExistsError extends DomainError {
  constructor() {
    super(ErrorCode.ACCOUNT_EXISTS, "An account with this address exists.");
  }
}
