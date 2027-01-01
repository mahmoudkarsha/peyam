import { DomainError } from "@/shared/errors/domain-error.js";
import { ErrorCode } from "@/shared/errors/generated/error-code.js";

/** There is no customer with this ID. */
export class CustomerNotFoundError extends DomainError {
  constructor() {
    super(ErrorCode.CUSTOMER_NOT_FOUND, "There is no such customer.");
  }
}

/** Nothing about a deleted customer changes, except that it comes back. */
export class CustomerDeletedError extends DomainError {
  constructor() {
    super(
      ErrorCode.CUSTOMER_DELETED,
      "This customer is deleted. Bring it back first.",
    );
  }
}

/** A customer keeps the organizations that they have. */
export class CustomerLimitBelowOrganizationsError extends DomainError {
  constructor(count: number) {
    super(
      ErrorCode.CUSTOMER_LIMIT_BELOW_ORGANIZATIONS,
      `The customer has ${String(count)} organizations. The number can't be lower.`,
    );
  }
}

/** A new link would let somebody else set the password of an owner who has their own. */
export class CustomerOwnerActiveError extends DomainError {
  constructor() {
    super(
      ErrorCode.CUSTOMER_OWNER_ACTIVE,
      "The owner has logged in and has their own password.",
    );
  }
}
