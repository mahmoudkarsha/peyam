import type { MemberRole } from "../../../../shared/member-role.js";

/** Somebody in an organization, as the people who manage members see them. */
export interface Member {
  /** Of the membership, for the audit log. Apps know people by `userId`. */
  readonly membershipId: string;
  readonly userId: string;
  readonly name: string;
  readonly email: string;
  readonly role: MemberRole;
  readonly joinedAt: Date;
  readonly handle?: string | undefined;
  readonly bio?: string | undefined;
  readonly pictureFileId?: string | undefined;
  /** Only what was said about this person: owners and admins always may. */
  readonly createsGroups: boolean;
}

/** One entry of the list, with its place in it. */
export interface ListedMember {
  readonly member: Member;
  /** The start of the name, as the database puts it in order. */
  readonly place: string;
}

/** Which members somebody wants. */
export interface MemberQuery {
  /** A part of the name, the handle or the email address. */
  readonly search?: string | undefined;
  readonly role?: MemberRole | undefined;
  /** The last entry of the page before. */
  readonly after?: readonly [place: string, userId: string] | undefined;
  readonly limit: number;
}

/** A membership to make. */
export interface NewMembership {
  readonly organizationId: string;
  readonly userId: string;
  readonly role: MemberRole;
}

/** The members of an organization. Every call is inside `runFor(organizationId, …)`. */
export abstract class MemberRepository {
  /** Makes everybody else who changes its members wait until the transaction ends. False when it is gone. */
  abstract lock(organizationId: string): Promise<boolean>;
  /** By name. */
  abstract list(
    organizationId: string,
    query: MemberQuery,
  ): Promise<ListedMember[]>;
  abstract find(
    organizationId: string,
    userId: string,
  ): Promise<Member | undefined>;
  /** In the order of the IDs of the people. */
  abstract listAfter(
    organizationId: string,
    after: string | undefined,
    limit: number,
  ): Promise<Member[]>;
  /** Only the IDs, in their order. */
  abstract idsAfter(
    organizationId: string,
    after: string | undefined,
    limit: number,
  ): Promise<string[]>;
  /** Undefined when it is gone. */
  abstract nameOfOrganization(
    organizationId: string,
  ): Promise<string | undefined>;
  /** @param email - In small letters. */
  abstract hasAddress(organizationId: string, email: string): Promise<boolean>;
  abstract countOwners(organizationId: string): Promise<number>;
  /** The owners and admins. */
  abstract managerIds(organizationId: string): Promise<string[]>;
  /** False when they are in it already. */
  abstract add(membership: NewMembership): Promise<boolean>;
  abstract setRole(
    organizationId: string,
    userId: string,
    role: MemberRole,
  ): Promise<void>;
  abstract remove(organizationId: string, userId: string): Promise<void>;
  /** Ends the open invitations of somebody who may not invite any more. Returns their IDs. */
  abstract cancelInvitationsOf(
    organizationId: string,
    inviterId: string,
  ): Promise<string[]>;
}
