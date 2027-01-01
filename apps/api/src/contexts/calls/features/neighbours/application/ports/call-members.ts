import type { MemberCaller } from "@/shared/authentication/caller.js";
import type { Locale } from "@/shared/languages/locale.js";

/** Somebody who gets an email. */
export interface Reader {
  readonly userId: string;
  readonly email: string;
  readonly locale: Locale;
}

/** The login with which somebody is in a call. */
export interface CallLogin {
  readonly userId: string;
  readonly sessionId?: string | undefined;
}

/** What the accounts and memberships say. No transaction is needed. */
export abstract class CallMembers {
  /** Whether they own or administer the organization. */
  abstract isAdministrator(caller: MemberCaller): Promise<boolean>;
  abstract ownersOf(organizationId: string): Promise<readonly Reader[]>;
  /** Undefined when they are no member (any more). */
  abstract member(
    organizationId: string,
    userId: string,
  ): Promise<Reader | undefined>;
  /** In the order of their IDs, from after this one. */
  abstract membersAfter(
    organizationId: string,
    userId: string | undefined,
    limit: number,
  ): Promise<readonly Reader[]>;
  abstract organizationsOf(userId: string): Promise<readonly string[]>;
  abstract nameOf(organizationId: string): Promise<string>;
  /** Who of them may no longer be here: no member, no login, or blocked. */
  abstract goneAmong(
    organizationId: string,
    logins: readonly CallLogin[],
  ): Promise<readonly string[]>;
}
