import type {
  OrganizationInvitation,
  StoredStatus,
  WantedInvitation,
} from "../../domain/organization-invitation.js";

/** An invitation with what is known only of its organization. */
export interface FoundInvitation {
  readonly invitation: OrganizationInvitation;
  readonly organization: { readonly id: string; readonly name: string };
}

/** An invitation to save. */
export interface NewInvitation extends WantedInvitation {
  readonly id: string;
  readonly inviterId: string;
  readonly tokenHash: string;
  readonly idempotencyKey?: string | undefined;
  readonly createdAt: Date;
  readonly expiresAt: Date;
}

/** The invitations to organizations. Every call is inside a transaction. Those of deleted organizations don't count. */
export abstract class OrganizationInvitationRepository {
  /** Those that were neither accepted nor revoked, also when their time is over. The newest first. */
  abstract listOpen(
    organizationId: string,
    limit: number,
    cursor?: string,
  ): Promise<OrganizationInvitation[]>;
  /** One that was neither accepted nor revoked. */
  abstract findOpen(
    organizationId: string,
    id: string,
  ): Promise<OrganizationInvitation | undefined>;
  /** Of any organization and in any status: whoever has the token was given it. */
  abstract findByToken(tokenHash: string): Promise<FoundInvitation | undefined>;
  /** The one that this key made in the last 24 hours. An older key is free again. */
  abstract findByKey(
    organizationId: string,
    idempotencyKey: string,
  ): Promise<OrganizationInvitation | undefined>;
  abstract add(
    organizationId: string,
    invitation: NewInvitation,
  ): Promise<void>;
  /** The link before it works no more. */
  abstract renew(
    organizationId: string,
    id: string,
    link: { tokenHash: string; expiresAt: Date },
  ): Promise<void>;
  abstract setStatus(
    organizationId: string,
    id: string,
    status: StoredStatus,
  ): Promise<void>;
  /** @param email - In small letters. Returns the IDs of those that it ended. */
  abstract revokeOpenFor(
    organizationId: string,
    email: string,
  ): Promise<string[]>;
  /** Of all organizations: what was accepted or revoked, or whose time was over, before this time. */
  abstract deleteEndedBefore(time: Date): Promise<void>;
  /** The address of an account. */
  abstract addressOf(userId: string): Promise<string | undefined>;
  /** Whether somebody can log in with this address. */
  abstract hasAccount(email: string): Promise<boolean>;
}
