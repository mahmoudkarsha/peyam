import type { Locale } from "@/shared/languages/locale.js";

/** The account of a new owner. */
export interface OwnerOrder {
  readonly name: string;
  readonly email: string;
  readonly locale: Locale;
  /** The first organization. It vouches for the address until the owner proves it. */
  readonly organizationId: string;
  /** Missing for an owner who gets a link by email. With it, they have to change the password when they log in. */
  readonly passwordHash?: string | undefined;
}

/** Accounts of owners, which the area `authentication` keeps. */
export abstract class OwnerAccounts {
  /** Before the transaction, because it takes a moment. */
  abstract hash(password: string): Promise<string>;
  /**
   * Inside the transaction. Returns the ID of the user.
   *
   * @throws DomainError with `ACCOUNT_EXISTS`
   */
  abstract make(order: OwnerOrder): Promise<string>;
  /** After the transaction: whoever waits for new accounts hears of it, such as an invitation of the same address. */
  abstract tellMade(account: { id: string; email: string }): Promise<void>;
  /**
   * Ends the earlier links of this person and saves the email with a new one, which works once and for 7 days. Inside the transaction:
   * nothing is sent when it fails.
   */
  abstract invite(userId: string, organizationName: string): Promise<void>;
}
