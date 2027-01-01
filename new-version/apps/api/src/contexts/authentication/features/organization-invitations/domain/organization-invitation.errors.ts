import { DomainError } from "@/shared/errors/domain-error.js";
import { ErrorCode } from "@/shared/errors/generated/error-code.js";

/** There is no open one with this ID here, or none with this token at all. */
export class InvitationNotFoundError extends DomainError {
  constructor() {
    super(
      ErrorCode.ORGANIZATION_INVITATION_NOT_FOUND,
      "There is no such invitation.",
    );
  }
}

const REASONS = {
  ACCEPTED: "This invitation has been used already.",
  REVOKED: "This invitation was withdrawn.",
  EXPIRED: "This invitation has expired.",
} as const;

/** Its link works no more. */
export class InvitationNotPendingError extends DomainError {
  constructor(status: keyof typeof REASONS) {
    super(ErrorCode.ORGANIZATION_INVITATION_NOT_PENDING, REASONS[status]);
  }
}

/** Somebody else was invited. */
export class InvitationForOtherAddressError extends DomainError {
  constructor() {
    super(
      ErrorCode.ORGANIZATION_INVITATION_FOR_OTHER_ADDRESS,
      "This invitation is for another email address.",
      { isDenied: true },
    );
  }
}

/** The key made an invitation for somebody else. */
export class InvitationKeyReusedError extends DomainError {
  constructor() {
    super(
      ErrorCode.IDEMPOTENCY_KEY_REUSED,
      "This key made another invitation already.",
    );
  }
}
