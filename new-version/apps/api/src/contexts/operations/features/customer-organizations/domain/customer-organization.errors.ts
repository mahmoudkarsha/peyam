import { DomainError } from "@/shared/errors/domain-error.js";
import { ErrorCode } from "@/shared/errors/generated/error-code.js";

/** There is no organization with this ID. */
export class OrganizationNotFoundError extends DomainError {
  constructor() {
    super(ErrorCode.ORGANIZATION_NOT_FOUND, "There is no such organization.");
  }
}

/** There is no user with this ID. */
export class PlatformUserNotFoundError extends DomainError {
  constructor() {
    super(ErrorCode.PLATFORM_USER_NOT_FOUND, "There is no such user.");
  }
}

/** A super admin can't lock themselves out. */
export class SelfBanError extends DomainError {
  constructor() {
    super(ErrorCode.PLATFORM_USER_SELF_BAN, "You can't ban yourself.");
  }
}
