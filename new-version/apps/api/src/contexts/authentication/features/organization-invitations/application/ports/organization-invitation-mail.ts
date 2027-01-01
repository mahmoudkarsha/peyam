/** The job that emails one link. The link lets somebody in, so the job is a secret (DES-MAIL-05c). */
export const SEND_ORGANIZATION_INVITATION = "send-organization-invitation";

/** What the job knows. Who gets the email is looked up when it is sent. */
export interface OrganizationInvitationJob {
  readonly token: string;
  readonly link: string;
}

/** The emails with the links of invitations. */
export abstract class OrganizationInvitationMail {
  /** Emails the link after the transaction. */
  abstract send(invitationId: string, token: string): Promise<void>;
}
