import { DomainError } from "@/shared/errors/domain-error.js";
import { ErrorCode } from "@/shared/errors/generated/error-code.js";

/** There is no invitation with this ID. */
export class AccountInvitationNotFoundError extends DomainError {
  constructor(id: string) {
    super(
      ErrorCode.ACCOUNT_INVITATION_NOT_FOUND,
      `Invitation ${id} does not exist.`,
    );
  }
}

/** It was accepted or revoked. */
export class AccountInvitationNotPendingError extends DomainError {
  constructor(id: string) {
    super(
      ErrorCode.ACCOUNT_INVITATION_NOT_PENDING,
      `Invitation ${id} was accepted or revoked already.`,
    );
  }
}

/** The link of an invitation is given once, so a repeated request can't be answered with the first answer. */
export class InvitationKeyReusedError extends DomainError {
  constructor() {
    super(
      ErrorCode.IDEMPOTENCY_KEY_REUSED,
      "This key made an invitation already. Its link can't be shown again.",
    );
  }
}
