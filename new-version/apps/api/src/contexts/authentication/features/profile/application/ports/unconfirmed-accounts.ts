/** An account whose address isn't confirmed. */
export interface UnconfirmedAccount {
  readonly id: string;
  /** Missing for one that got a link to choose the first one. */
  readonly passwordHash?: string;
  readonly passwordChangedAt?: Date;
}

/** What a second sign-up brings. */
export interface NewPassword {
  readonly passwordHash: string;
  readonly name: string;
  readonly at: Date;
}

/**
 * The accounts that the login library keeps, as far as proving an address needs them. Every call is inside a transaction.
 */
export abstract class UnconfirmedAccounts {
  abstract passwordHashOf(userId: string): Promise<string | undefined>;
  abstract findByEmail(email: string): Promise<string | undefined>;
  /** Holds the account until the transaction ends. Undefined when it is confirmed, or isn't there. */
  abstract lock(userId: string): Promise<UnconfirmedAccount | undefined>;
  /**
   * Whether nobody has proven yet that the address is theirs. Also true when an admin vouched for it, whose account works already: the
   * admin knew its first password. Holds the account until the transaction ends.
   */
  abstract isUnproven(userId: string): Promise<boolean>;
  /**
   * Keeps every later sign-up from replacing the password, because the account is about to be confirmed: the library confirms it after
   * this transaction.
   */
  abstract claim(userId: string): Promise<void>;
  abstract isClaimed(userId: string): Promise<boolean>;
  /** False when the account has no password that could be replaced. */
  abstract replacePassword(
    userId: string,
    wanted: NewPassword,
  ): Promise<boolean>;
  /** On all devices. */
  abstract endSessions(userId: string): Promise<void>;
  /** Nobody can log in with a password until a new one is chosen. */
  abstract removePassword(userId: string): Promise<void>;
  /** Sessions and the second factor: whatever somebody added before the address was proven. */
  abstract removeAccessButPassword(userId: string): Promise<void>;
  abstract confirm(userId: string): Promise<void>;
  /** Holds the token until the transaction ends, so that the library can't use it up in the middle. */
  abstract userOfResetToken(token: string): Promise<string | undefined>;
  abstract addResetToken(userId: string, token: string): Promise<void>;
}
