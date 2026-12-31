import { DomainError } from "@/shared/errors/domain-error.js";
import { ErrorCode } from "@/shared/errors/generated/error-code.js";
import type { MailProblem } from "./mail-problem.js";

/** One email. A program that shows no HTML shows `text`. */
export interface Email {
  readonly to: string;
  readonly subject: string;
  readonly text: string;
  readonly html: string;
}

/** Sends emails. */
export abstract class EmailSender {
  /**
   * Sends one email.
   *
   * @throws EmailError when the mail server refuses it, or doesn't answer.
   * @throws MailServerMissingError when there is none.
   */
  abstract send(email: Email): Promise<void>;
}

/** An email that wasn't sent. It never has the address or the text in it, so it can be logged. */
export class EmailError extends Error {
  /** Whether the same email can work later. */
  readonly isWorthRepeating: boolean;

  /**
   * @param code - What went wrong, such as `ESOCKET`.
   * @param answer - The number that the mail server answered. It says 5xx to what it will never take.
   */
  constructor(
    code: string,
    answer?: number,
    readonly problem: MailProblem = "REFUSED",
  ) {
    super(
      `the mail server didn't take the email: ${code} ${answer ?? ""}`.trim(),
    );
    this.name = "EmailError";
    this.isWorthRepeating =
      answer === undefined ? code !== "EENVELOPE" : answer < 500;
  }
}

/** Nobody has set up a mail server. A job that needs one is tried again, and then waits with this code among the failed ones. */
export class MailServerMissingError extends DomainError {
  constructor() {
    super(ErrorCode.MAIL_SERVER_MISSING, "There is no mail server.");
  }
}
