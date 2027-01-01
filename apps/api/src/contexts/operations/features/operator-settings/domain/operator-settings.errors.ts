import type { MailProblem } from "@/shared/email/mail-problem.js";
import { DomainError } from "@/shared/errors/domain-error.js";
import { ErrorCode } from "@/shared/errors/generated/error-code.js";

/** The host isn't public, or doesn't exist. */
export class MailHostNotAllowedError extends DomainError {
  constructor() {
    super(
      ErrorCode.MAIL_HOST_NOT_ALLOWED,
      "The mail server has to be a public one that exists.",
    );
  }
}

/** The stored password belongs to another server, or there is none. */
export class MailPasswordRequiredError extends DomainError {
  constructor() {
    super(
      ErrorCode.MAIL_PASSWORD_REQUIRED,
      "Enter the password of this mail server.",
    );
  }
}

/** The server didn't take the test email. What it answered itself is told to nobody. */
export class MailTestFailedError extends DomainError {
  constructor(readonly reason: MailProblem) {
    super(ErrorCode.MAIL_TEST_FAILED, "The test email wasn't sent.");
  }

  override get extensions(): Readonly<Record<string, unknown>> {
    return { reason: this.reason };
  }
}
