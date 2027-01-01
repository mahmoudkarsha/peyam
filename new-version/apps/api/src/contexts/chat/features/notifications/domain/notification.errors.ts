import { DomainError } from "@/shared/errors/domain-error.js";
import { ErrorCode } from "@/shared/errors/generated/error-code.js";

/** There is none with this ID, or it belongs to somebody else. */
export class PushSubscriptionNotFoundError extends DomainError {
  constructor() {
    super(
      ErrorCode.PUSH_SUBSCRIPTION_NOT_FOUND,
      "You have no subscription with this ID.",
    );
  }
}

/** There is none with this ID, or it belongs to somebody else. */
export class PushDeviceNotFoundError extends DomainError {
  constructor() {
    super(ErrorCode.PUSH_DEVICE_NOT_FOUND, "You have no device with this ID.");
  }
}
