import type { Locale } from "@/shared/languages/locale.js";

/** What is known about the account of an address. */
export interface KnownAccount {
  readonly id: string;
  /** Whether the address was confirmed, or an admin vouched for it. */
  readonly isUsable: boolean;
}

/** An account for an address that only an admin says is theirs. */
export interface VouchedAccount {
  readonly id: string;
  readonly name: string;
  /** In small letters. */
  readonly email: string;
  readonly locale: Locale;
  /** Missing for somebody who gets a link to choose one. */
  readonly passwordHash?: string | undefined;
  /** The organization whose admin makes it. */
  readonly vouchedById: string;
  /** Whether the admin chose the password, so that they have to choose another one. */
  readonly mustChangePassword: boolean;
}

/** The accounts that the login library keeps, as far as making them needs it. Every call is inside a transaction. */
export abstract class AccountRepository {
  abstract findByEmail(email: string): Promise<KnownAccount | undefined>;
  /** False when the address got one at the same moment. */
  abstract addVouched(account: VouchedAccount): Promise<boolean>;
  /** Removes an account that nobody confirmed. */
  abstract removeUnconfirmed(id: string): Promise<void>;
}
