import type { Page } from "@/shared/http/page.js";

/** An organization as the platform knows it: never anything that is in it. */
export interface OrganizationEntry {
  readonly id: string;
  readonly customerId: string;
  readonly name: string;
  readonly slug: string;
  readonly createdAt: Date;
  readonly members: number;
}

/** A member, with what support needs to reach them. */
export interface MemberEntry {
  readonly userId: string;
  readonly name: string;
  readonly email: string;
  readonly role: "OWNER" | "ADMIN" | "MEMBER";
  readonly banned: boolean;
  readonly createdAt: Date;
}

/** Both are missing unless nobody may use it. */
export interface Suspension {
  readonly suspendedAt?: Date | undefined;
  readonly suspendedReason?: string | undefined;
}

/** Which part of a list. */
export interface ListQuery {
  readonly search?: string | undefined;
  readonly limit: number;
  readonly cursor?: string | undefined;
}

/** The organizations of all customers, which the area `organizations` keeps. Every call opens a transaction of its own. */
export abstract class OrganizationBook {
  /** The newest first. The search is for a part of the name or slug, whatever the case. */
  abstract list(query: ListQuery): Promise<Page<OrganizationEntry>>;
  abstract find(id: string): Promise<OrganizationEntry | undefined>;
  /** The oldest first. */
  abstract members(organizationId: string): Promise<readonly MemberEntry[]>;
  /** Those that are in use. */
  abstract count(): Promise<number>;
  /** False when it isn't there. It writes its own entry of the audit log. */
  abstract rename(organizationId: string, name: string): Promise<boolean>;
  abstract suspension(organizationId: string): Promise<Suspension>;
  /** Everybody of the organization is refused from the next request, and its work ends. It writes its own entry of the audit log. */
  abstract suspend(organizationId: string, reason: string): Promise<Suspension>;
  /** The same for the entry. Nothing starts again. */
  abstract lift(organizationId: string): Promise<Suspension>;
}
