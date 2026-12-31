import type { Page } from "@/shared/http/page.js";
import type { ListQuery } from "./organization-book.js";

/** A user of the platform, as a super admin sees them. */
export interface PlatformUser {
  readonly id: string;
  readonly isSuperAdmin: boolean;
  readonly twoFactorEnabled: boolean;
  readonly name: string;
  readonly email: string;
  readonly emailVerified: boolean;
  readonly banned: boolean;
  readonly banReason?: string | undefined;
  readonly banExpiresAt?: Date | undefined;
  readonly createdAt: Date;
}

/** Why and for how long. */
export interface Ban {
  readonly reason?: string | undefined;
  /** For good when missing. */
  readonly expiresAt?: Date | undefined;
}

/** The accounts of all users, which the area `authentication` keeps. Each call joins the transaction that is open. */
export abstract class PlatformUsers {
  /** The newest first. The search is for a part of the email address, whatever the case. */
  abstract list(query: ListQuery): Promise<Page<PlatformUser>>;
  abstract find(id: string): Promise<PlatformUser | undefined>;
  abstract count(): Promise<number>;
  /**
   * Holds all super admins until the transaction ends, and says whether this one still counts: of two who ban each other at the
   * same moment, only the first gets through.
   */
  abstract holdSuperAdmins(actorId: string): Promise<boolean>;
  /** Signs them out everywhere, and nothing works for them any more. */
  abstract ban(id: string, ban: Ban): Promise<void>;
  abstract unban(id: string): Promise<void>;
  /** Signs them out everywhere. */
  abstract endSessions(id: string): Promise<void>;
}
