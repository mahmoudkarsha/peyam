/** What an email about a plan says. Each one has its texts in every language. */
export type PlanLetterKind =
  | "ENDS_SOON_FOR_OWNERS"
  | "ENDS_SOON_FOR_US"
  | "STORAGE_NEARLY_FULL_FOR_OWNERS"
  | "STORAGE_NEARLY_FULL_FOR_US"
  | "STORAGE_FULL_FOR_OWNERS"
  | "STORAGE_FULL_FOR_US"
  | "RECORDING_OFF_FOR_OWNERS";

/** An email to several people. Only numbers, dates and the name of the customer. */
export interface PlanLetter {
  readonly kind: PlanLetterKind;
  readonly customerId: string;
  readonly customerName: string;
  /** A day, such as `2027-01-31`. */
  readonly day?: string | undefined;
}

/** Saves the emails with the change that they are about. They are sent afterwards, each on its own. Inside a transaction. */
export abstract class PlanMail {
  /** Every owner of an organization of the customer, in their language. */
  abstract toOwners(letter: PlanLetter): Promise<void>;
  /** Every super admin. */
  abstract toSuperAdmins(letter: PlanLetter): Promise<void>;
}

/** The job that sends one of them to one person. Its subject is the ID of the person, and its data the {@link PlanLetter}. */
export const SEND_PLAN_EMAIL = "send-plan-email";
