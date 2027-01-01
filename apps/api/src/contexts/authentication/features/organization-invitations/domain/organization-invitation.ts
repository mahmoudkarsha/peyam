import { randomBytes } from "node:crypto";
import type { Locale } from "@/shared/languages/locale.js";
import {
  InvitationForOtherAddressError,
  InvitationKeyReusedError,
  InvitationNotPendingError,
} from "./organization-invitation.errors.js";

/** What somebody can be invited as. A member becomes an owner only when an owner says so. */
export const INVITED_ROLES = ["ADMIN", "MEMBER"] as const;

/** One of {@link INVITED_ROLES}. */
export type InvitedRole = (typeof INVITED_ROLES)[number];

/** What an invitation is at one moment. */
export type InvitationStatus = "PENDING" | "ACCEPTED" | "EXPIRED" | "REVOKED";

/** What is kept of it: whether its time is over is only known at the moment that somebody asks. */
export type StoredStatus = Exclude<InvitationStatus, "EXPIRED">;

/** What an owner or admin asks for. */
export interface WantedInvitation {
  /** In small letters. */
  readonly email: string;
  readonly role: InvitedRole;
  /** The language of the email. */
  readonly locale: Locale;
}

/** An invitation to join an organization, by a link. */
export interface OrganizationInvitation extends WantedInvitation {
  readonly id: string;
  readonly status: StoredStatus;
  readonly invitedBy: { readonly id: string; readonly name: string };
  readonly createdAt: Date;
  readonly expiresAt: Date;
}

const DAY_MS = 86_400_000;
const DAYS = 7;
/** How long the address is still kept after the invitation was accepted or revoked, or its time was over. */
const KEPT_DAYS = 30;
/** 256 random bits: nobody guesses them. */
const TOKEN_BYTES = 32;

/** The secret in the link: 43 characters. Only its hash is kept. */
export function newToken(): string {
  return randomBytes(TOKEN_BYTES).toString("base64url");
}

/** An invitation works for 7 days, and so does one that was sent again. */
export function endOf(start: Date): Date {
  return new Date(start.getTime() + DAYS * DAY_MS);
}

/** What ended before this time isn't kept any longer. */
export const keptSince = (now: Date): Date =>
  new Date(now.getTime() - KEPT_DAYS * DAY_MS);

/** What the invitation is now. */
export function statusOf(
  { status, expiresAt }: Pick<OrganizationInvitation, "status" | "expiresAt">,
  now: Date,
): InvitationStatus {
  return status === "PENDING" && expiresAt <= now ? "EXPIRED" : status;
}

/** @throws InvitationNotPendingError when it was used or revoked, or its time is over. */
export function refuseClosed(
  invitation: OrganizationInvitation,
  now: Date,
): void {
  const status = statusOf(invitation, now);
  if (status !== "PENDING") throw new InvitationNotPendingError(status);
}

/**
 * Whether the account of this address may take the invitation.
 *
 * @throws InvitationNotPendingError when it was used or revoked, or its time is over.
 * @throws InvitationForOtherAddressError when somebody else was invited.
 */
export function refuseTaking(
  invitation: OrganizationInvitation,
  email: string,
  now: Date,
): void {
  refuseClosed(invitation, now);
  if (invitation.email !== email.toLowerCase())
    throw new InvitationForOtherAddressError();
}

/** @throws InvitationKeyReusedError when a repeated request asks for something else than the first one. */
export function refuseOtherOrder(
  made: OrganizationInvitation,
  { email, role }: WantedInvitation,
): void {
  if (made.email !== email || made.role !== role)
    throw new InvitationKeyReusedError();
}
