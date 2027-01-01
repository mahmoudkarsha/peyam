import type { Page } from "@/shared/http/page.js";
import type { AccountInvitation } from "../../domain/account-invitation.js";

/** Keeps the account invitations. Every call is inside a transaction. */
export abstract class AccountInvitationRepository {
  /** Lets no other transaction invite or revoke this address until this one ends. */
  abstract lock(email: string): Promise<void>;
  abstract find(id: string): Promise<AccountInvitation | undefined>;
  /** The invitation with this hash that can still be used. */
  abstract findUsableByToken(
    tokenHash: string,
    now: Date,
  ): Promise<AccountInvitation | undefined>;
  abstract isKeyUsed(idempotencyKey: string): Promise<boolean>;
  abstract list(
    limit: number,
    cursor?: string,
  ): Promise<Page<AccountInvitation>>;
  abstract add(
    invitation: AccountInvitation,
    tokenHash: string,
    idempotencyKey?: string,
  ): Promise<void>;
  /** Saves that it was revoked. False when somebody else accepted or revoked it first. */
  abstract revoke(invitation: AccountInvitation): Promise<boolean>;
  abstract revokeOpenFor(email: string, at: Date): Promise<void>;
  /** Uses up every usable invitation of the address, and returns their IDs. */
  abstract acceptAllFor(
    email: string,
    userId: string,
    at: Date,
  ): Promise<readonly string[]>;
  /** Whether this account was made with one. */
  abstract hasAccepted(userId: string): Promise<boolean>;
  /** Deletes those that were accepted, revoked or over before this time. */
  abstract deleteEndedBefore(time: Date): Promise<void>;
  abstract accountExists(email: string): Promise<boolean>;
  /** The name of an account that exists. */
  abstract accountName(userId: string): Promise<string>;
}
