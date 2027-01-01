import { DomainError } from "@/shared/errors/domain-error.js";
import { ErrorCode } from "@/shared/errors/generated/error-code.js";

/** It isn't the active organization of the caller, or it is gone already. */
export class OrganizationNotFoundError extends DomainError {
  constructor() {
    super(ErrorCode.ORGANIZATION_NOT_FOUND, "There is no such organization.");
  }
}

/** Another organization has the slug. */
export class OrganizationSlugTakenError extends DomainError {
  constructor() {
    super(
      ErrorCode.ORGANIZATION_SLUG_TAKEN,
      "Another organization has this slug.",
    );
  }
}

/** One email address belongs to one customer only. */
export class AccountInOtherCustomerError extends DomainError {
  constructor() {
    super(
      ErrorCode.ACCOUNT_IN_OTHER_CUSTOMER,
      "This person is in an organization of another customer.",
    );
  }
}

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
