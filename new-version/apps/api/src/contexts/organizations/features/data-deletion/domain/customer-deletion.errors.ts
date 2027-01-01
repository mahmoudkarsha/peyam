import { DomainError } from "@/shared/errors/domain-error.js";
import { ErrorCode } from "@/shared/errors/generated/error-code.js";

/** Whoever deletes a customer writes its name, so that nobody deletes another one by mistake. */
export class CustomerNameWrongError extends DomainError {
  constructor() {
    super(
      ErrorCode.CUSTOMER_NAME_WRONG,
      "This isn't the name of the customer.",
    );
  }
}

/** There is nothing to bring back. */
export class CustomerNotDeletedError extends DomainError {
  constructor() {
    super(ErrorCode.CUSTOMER_NOT_DELETED, "This customer isn't deleted.");
  }
}

/** The 30 days are over, and its data is being erased. */
export class CustomerErasedError extends DomainError {
  constructor() {
    super(
      ErrorCode.CUSTOMER_ERASED,
      "The time to bring this customer back is over.",
    );
  }
}
