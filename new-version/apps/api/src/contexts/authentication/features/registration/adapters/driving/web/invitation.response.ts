import type { Locale } from "@/shared/languages/locale.js";
import type {
  AccountInvitation,
  InvitationStatus,
} from "../../../domain/account-invitation.js";

/** An invitation, as the contract describes it. */
export interface AccountInvitationResponse {
  id: string;
  email: string;
  locale: Locale;
  status: InvitationStatus;
  invitedBy?: { id: string; name: string };
  expiresAt: string;
  acceptedAt?: string;
  createdAt: string;
}

/** Without the hash of the token, which never leaves the database. */
export function toInvitationResponse(
  invitation: AccountInvitation,
): AccountInvitationResponse {
  const { id, email, locale, invitedBy, expiresAt, acceptedAt, createdAt } =
    invitation.state;
  return {
    id,
    email,
    locale,
    status: invitation.status(new Date()),
    ...(invitedBy === undefined ? {} : { invitedBy }),
    expiresAt: expiresAt.toISOString(),
    ...(acceptedAt === undefined
      ? {}
      : { acceptedAt: acceptedAt.toISOString() }),
    createdAt: createdAt.toISOString(),
  };
}
