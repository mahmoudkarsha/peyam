import { randomInt } from "node:crypto";
import type { Locale } from "@/shared/languages/locale.js";
import { AccountInvitationNotPendingError } from "./account-invitation.errors.js";

/** What an invitation is at one moment. */
export type InvitationStatus = "PENDING" | "ACCEPTED" | "EXPIRED" | "REVOKED";

/** Everything that is known about an invitation to create an account. */
export interface AccountInvitationState {
  readonly id: string;
  /** In small letters. */
  readonly email: string;
  readonly locale: Locale;
  /** The super admin. Missing when that account is gone. */
  readonly invitedBy?: { readonly id: string; readonly name: string };
  readonly createdAt: Date;
  readonly expiresAt: Date;
  readonly acceptedAt?: Date;
  readonly revokedAt?: Date;
}

const TOKEN_LENGTH = 40;
const LETTERS =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
/** How long an invitation lasts when nothing is said. */
export const DEFAULT_DAYS = 7;
/** How long one is still listed after it was accepted or revoked, or its time was over. */
const KEPT_DAYS = 30;
const DAY_MS = 86_400_000;

/** The secret in the link. Only its hash is kept. */
export function newInvitationToken(): string {
  return Array.from({ length: TOKEN_LENGTH }, () =>
    LETTERS.charAt(randomInt(LETTERS.length)),
  ).join("");
}

/** What ended before this time isn't kept any longer. */
export const keptSince = (now: Date): Date =>
  new Date(now.getTime() - KEPT_DAYS * DAY_MS);

/** An invitation of one address. */
export class AccountInvitation {
  private constructor(private current: AccountInvitationState) {}

  static create(values: {
    id: string;
    email: string;
    locale: Locale;
    invitedBy: { id: string; name: string };
    now: Date;
    days?: number;
  }): AccountInvitation {
    const { id, locale, invitedBy, now, days = DEFAULT_DAYS } = values;
    return new AccountInvitation({
      id,
      email: values.email.toLowerCase(),
      locale,
      invitedBy,
      createdAt: now,
      expiresAt: new Date(now.getTime() + days * DAY_MS),
    });
  }

  static restore(state: AccountInvitationState): AccountInvitation {
    return new AccountInvitation(state);
  }

  get state(): AccountInvitationState {
    return this.current;
  }

  get id(): string {
    return this.current.id;
  }

  status(now: Date): InvitationStatus {
    const { acceptedAt, revokedAt, expiresAt } = this.current;
    if (acceptedAt !== undefined) return "ACCEPTED";
    if (revokedAt !== undefined) return "REVOKED";
    return expiresAt <= now ? "EXPIRED" : "PENDING";
  }

  /** @throws AccountInvitationNotPendingError when it was accepted or revoked. An expired one can be revoked. */
  revoke(at: Date): void {
    const status = this.status(at);
    if (status === "ACCEPTED" || status === "REVOKED")
      throw new AccountInvitationNotPendingError(this.id);
    this.current = { ...this.current, revokedAt: at };
  }
}
