import { DomainError } from "@/shared/errors/domain-error.js";
import { ErrorCode } from "@/shared/errors/generated/error-code.js";

/** There is no payment with this ID. */
export class PaymentNotFoundError extends DomainError {
  constructor() {
    super(ErrorCode.PAYMENT_NOT_FOUND, "There is no such payment.");
  }
}

/** Only the last one of a customer can be taken back: the dates of the later ones come from it. */
export class PaymentNotNewestError extends DomainError {
  constructor() {
    super(
      ErrorCode.PAYMENT_NOT_NEWEST,
      "This isn't the newest payment of the customer, or it was taken back already.",
    );
  }
}
