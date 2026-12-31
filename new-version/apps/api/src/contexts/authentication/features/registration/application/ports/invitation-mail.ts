/** The job that emails one link. The link creates an account, so the job is a secret (DES-MAIL-05c). */
export const SEND_ACCOUNT_INVITATION = "send-account-invitation";

/** What the job knows. Who gets the email is looked up when it is sent. */
export interface AccountInvitationJob {
  readonly link: string;
  readonly expiresAt: string;
}

/** Emails the link of an account invitation, after the transaction. */
export abstract class InvitationMail {
  /** Returns the link, which is shown to the super admin once. */
  abstract send(invitation: {
    id: string;
    token: string;
    expiresAt: Date;
  }): Promise<string>;
}
