/** The job that sends the email. The link in it opens an account, so the job is a secret (DES-MAIL-05c). */
export const SEND_PLATFORM_ACCOUNT_EMAIL = "send-platform-account-email";

/** What the job knows. Who gets the email is looked up when it is sent, so no address waits in the queue. */
export interface AccountEmailJob {
  readonly url: string;
  readonly organizationName: string;
}

/** Emails to people about an account that a super admin made. Inside a transaction: nothing is sent when it fails. */
export abstract class AccountMail {
  /** A link with which they choose their first password. It works once and for 7 days. */
  abstract accountMade(userId: string, organizationName: string): Promise<void>;
}
