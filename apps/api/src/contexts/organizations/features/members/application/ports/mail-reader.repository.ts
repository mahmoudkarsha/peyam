import type { Locale } from "@/shared/languages/locale.js";

/** A member, as an email needs them. */
export interface MailReader {
  readonly userId: string;
  readonly name: string;
  readonly email: string;
  readonly locale: Locale;
}

/** Which members. In the order of their IDs. */
export interface MailReaderQuery {
  readonly role?: "OWNER" | undefined;
  readonly userId?: string | undefined;
  /** From after this one. */
  readonly after?: string | undefined;
  readonly limit?: number | undefined;
}

/** Looks members up for an email. Every call is inside a transaction. */
export abstract class MailReaderRepository {
  abstract find(
    organizationId: string,
    query: MailReaderQuery,
  ): Promise<MailReader[]>;
  abstract organizationsOf(userId: string): Promise<string[]>;
  abstract nameOf(organizationId: string): Promise<string | undefined>;
}
