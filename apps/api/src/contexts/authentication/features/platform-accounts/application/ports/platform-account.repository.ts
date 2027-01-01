import type { Page } from "@/shared/http/page.js";
import type { Locale } from "@/shared/languages/locale.js";
import type { Ban } from "../../domain/ban.js";

/** An account, as a super admin sees it. */
export interface PlatformAccount {
  readonly id: string;
  readonly name: string;
  readonly email: string;
  readonly emailVerified: boolean;
  readonly isSuperAdmin: boolean;
  readonly twoFactorEnabled: boolean;
  readonly banned: boolean;
  /** Both only while the ban counts. */
  readonly banReason?: string | undefined;
  readonly banExpiresAt?: Date | undefined;
  readonly createdAt: Date;
}

/** Somebody who hears of a change of the platform, in their language. */
export interface SuperAdmin {
  readonly id: string;
  readonly email: string;
  readonly locale: Locale;
}

/** Which part of the list. */
export interface AccountQuery {
  /** A part of the email address, whatever the case. */
  readonly search?: string | undefined;
  readonly limit: number;
  /** The ID of the last one of the page before. */
  readonly cursor?: string | undefined;
}

/** The accounts of everybody, in the tables of the login library. Every call is inside a transaction. */
export abstract class PlatformAccountRepository {
  /** The newest first. */
  abstract list(query: AccountQuery): Promise<Page<PlatformAccount>>;
  abstract find(id: string): Promise<PlatformAccount | undefined>;
  abstract count(): Promise<number>;
  /** All super admins, also those that are banned. */
  abstract superAdmins(): Promise<readonly SuperAdmin[]>;
  /** Holds all super admins who aren't banned until the transaction ends, and returns their IDs. */
  abstract holdSuperAdmins(): Promise<readonly string[]>;
  abstract ban(id: string, ban: Ban): Promise<void>;
  abstract unban(id: string): Promise<void>;
  /** Signs them out everywhere. */
  abstract endSessions(id: string): Promise<void>;
  abstract endSessionsOf(ids: readonly string[]): Promise<void>;
  /** The links that set a password and weren't used stop working. */
  abstract endPasswordLinks(id: string): Promise<void>;
}
