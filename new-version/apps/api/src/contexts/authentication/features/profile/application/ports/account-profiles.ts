import type { Locale } from "@/shared/languages/locale.js";

/** The role of a member in an organization. */
export type MemberRole = "OWNER" | "ADMIN" | "MEMBER";

/** An account as its owner sees it. */
export interface Account {
  readonly user: { id: string; email: string; name: string; locale: Locale };
  readonly organizations: readonly {
    id: string;
    name: string;
    slug: string;
    role: MemberRole;
  }[];
  readonly superAdmin: boolean;
  readonly twoFactorEnabled: boolean;
}

/** What somebody changes about their account. What is left out stays. */
export interface AccountChanges {
  readonly name?: string | undefined;
  readonly locale?: Locale | undefined;
}

/** Reads who somebody is and where they work, and keeps their name and language. Every call is inside a transaction. */
export abstract class AccountProfiles {
  abstract describe(userId: string): Promise<Account>;
  abstract change(userId: string, changes: AccountChanges): Promise<void>;
}
