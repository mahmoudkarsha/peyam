import { DomainError } from "@/shared/errors/domain-error.js";
import { ErrorCode } from "@/shared/errors/generated/error-code.js";

/** There is no such person in the organization of the caller. */
export class MemberNotFoundError extends DomainError {
  constructor() {
    super(
      ErrorCode.MEMBER_NOT_FOUND,
      "There is no such person in this organization.",
    );
  }
}

/** Whoever goes themselves leaves the organization. */
export class MemberIsSelfError extends DomainError {
  constructor() {
    super(
      ErrorCode.MEMBER_IS_SELF,
      "This is yourself. Leave the organization instead.",
    );
  }
}

/** The person is in the organization already. */
export class MemberExistsError extends DomainError {
  constructor() {
    super(
      ErrorCode.MEMBER_EXISTS,
      "The person with this address is in the organization already.",
    );
  }
}

/** Nobody would own the organization any more. */
export class LastOwnerError extends DomainError {
  constructor() {
    super(
      ErrorCode.ORGANIZATION_LAST_OWNER,
      "This is the only owner. Make somebody else an owner first.",
    );
  }
}
