import { DomainError } from "@/shared/errors/domain-error.js";
import { ErrorCode } from "@/shared/errors/generated/error-code.js";

/** They have no second factor, or didn't send a code of it. */
export class SecondFactorNeededError extends DomainError {
  constructor() {
    super(
      ErrorCode.SECOND_FACTOR_NEEDED,
      "This needs a code of your second factor.",
    );
  }
}

/** It never says which of the two is wrong: that would let somebody find out one after the other. */
export class ConfirmationFailedError extends DomainError {
  constructor() {
    super(ErrorCode.CONFIRMATION_FAILED, "The password or the code is wrong.");
  }
}
