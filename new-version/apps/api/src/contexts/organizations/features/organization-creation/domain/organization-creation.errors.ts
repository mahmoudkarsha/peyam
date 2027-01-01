import { DomainError } from "@/shared/errors/domain-error.js";
import { ErrorCode } from "@/shared/errors/generated/error-code.js";

/** The customer has as many organizations as they may have. */
export class OrganizationLimitReachedError extends DomainError {
  /** @param nextRemoval - The day on which a deleted one gives its place back, if there is one. */
  constructor(nextRemoval?: string) {
    super(
      ErrorCode.ORGANIZATION_LIMIT_REACHED,
      nextRemoval === undefined
        ? "You can't have a further organization. Ask support."
        : `You can't have a further organization yet. One that you deleted counts until its data is removed, on ${nextRemoval}. Ask support if you need one before.`,
    );
  }
}

/** Nobody can become a customer by themselves now. */
export class RegistrationDisabledError extends DomainError {
  constructor() {
    super(
      ErrorCode.REGISTRATION_DISABLED,
      "Nobody can sign up at the moment. Ask support.",
    );
  }
}

/** A new organization would undo the suspension of one that they own. */
export class OwnsSuspendedOrganizationError extends DomainError {
  constructor() {
    super(
      ErrorCode.ORGANIZATION_SUSPENDED,
      "You own a suspended organization. Ask support.",
    );
  }
}
