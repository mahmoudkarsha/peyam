import type { Locale } from "@/shared/languages/locale.js";

/** What is known about the account of an address. */
export interface KnownAccount {
  readonly id: string;
  /** Whether the address was confirmed, or an admin vouched for it. */
  readonly isUsable: boolean;
}

/** An account that somebody gets from an organization. */
export interface GivenAccount {
  readonly id: string;
  readonly name: string;
  /** In small letters. */
  readonly email: string;
  readonly locale: Locale;
  /** Missing for somebody who gets a link to choose one. */
  readonly passwordHash?: string | undefined;
  /** The organization whose admin says that the address is theirs. Missing for somebody who came with a link from their mailbox. */
  readonly vouchedById?: string | undefined;
  /** Whether the admin chose the password, so that they have to choose another one. */
  readonly mustChangePassword: boolean;
}

/** The accounts that the login library keeps, as far as making them needs it. Every call is inside a transaction. */
export abstract class AccountRepository {
  abstract findByEmail(email: string): Promise<KnownAccount | undefined>;
  /** False when the address got one at the same moment. */
  abstract add(account: GivenAccount): Promise<boolean>;
  /**
   * Erases an account with everything that is kept of the person by their address. False when they are in an organization, are a super
   * admin, or are gone already.
   */
  abstract erase(id: string): Promise<boolean>;
  /** Removes an account that nobody confirmed. */
  abstract removeUnconfirmed(id: string): Promise<void>;
}
