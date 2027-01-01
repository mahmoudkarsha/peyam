/** Tells one owner by email that somebody else became an owner. */
export const SEND_NEW_OWNER_EMAIL = "send-new-owner-email";

/** About whom. Names and addresses aren't in it: they are read when the email is written. */
export interface NewOwnerLetter {
  readonly organizationId: string;
  readonly newOwnerId: string;
}

/** Whoever becomes an owner sees everything of an organization, also its recordings. So those who are owners already hear of it. */
export abstract class OwnerMail {
  /** Saves one job for each other owner, in the open transaction: no email without the change, and no change without the emails. */
  abstract tellOwners(letter: NewOwnerLetter): Promise<void>;
}
