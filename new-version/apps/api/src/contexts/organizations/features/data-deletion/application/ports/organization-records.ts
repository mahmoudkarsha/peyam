import type { MemberRole } from "../../../../shared/member-role.js";

/** What is known of an organization that is about to go. */
export interface OrganizationRecord {
  readonly name: string;
  readonly slug: string;
  /** Since when it is switched off. */
  readonly deletedAt?: Date | undefined;
  /** Since when its customer is deleted. */
  readonly customerDeletedAt?: Date | undefined;
}

/** One whose data waits for the removal. */
export interface SwitchedOffOrganization {
  readonly id: string;
  readonly deletedAt: Date;
}

/** The table `organizations` of the login, which our own code writes. Each call is inside a transaction. */
export abstract class OrganizationRecords {
  /** Nobody else changes it, or joins it, until the transaction ends. */
  abstract lock(
    organizationId: string,
  ): Promise<OrganizationRecord | undefined>;
  /** What somebody is in it now. Undefined when they are no member any more. */
  abstract roleOf(
    organizationId: string,
    userId: string,
  ): Promise<MemberRole | undefined>;
  /** Nobody works in it or can join it from now on. Everything else stays as it is. */
  abstract switchOff(organizationId: string, at: Date): Promise<void>;
  /** Those that were switched off before this time, the oldest first. */
  abstract switchedOffBefore(before: Date): Promise<SwitchedOffOrganization[]>;
  /** Its members who are in no other organization, in parts of at most 500, without super admins. */
  abstract onlyHere(
    organizationId: string,
  ): Promise<readonly (readonly string[])[]>;
  /** With its members and invitations. Its customer may have one more again. */
  abstract remove(organizationId: string): Promise<void>;
  abstract exists(organizationId: string): Promise<boolean>;
}
