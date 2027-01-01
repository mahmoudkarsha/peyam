import type { Locale } from "@/shared/languages/locale.js";
import type { InspectedInvitation } from "../../../application/invitation-link.service.js";
import {
  type InvitationStatus,
  type InvitedRole,
  type OrganizationInvitation,
  statusOf,
} from "../../../domain/organization-invitation.js";

/** An invitation, as owners and admins see it. Its link is in no answer. */
export interface OrganizationInvitationResponse {
  id: string;
  email: string;
  role: InvitedRole;
  locale: Locale;
  status: InvitationStatus;
  invitedBy: { id: string; name: string };
  expiresAt: string;
  createdAt: string;
}

/** An invitation, as the holder of its link sees it. */
export interface InspectedInvitationResponse {
  organizationName: string;
  invitedByName: string;
  email: string;
  role: InvitedRole;
  status: InvitationStatus;
  expiresAt: string;
  accountExists: boolean;
}

/** For owners and admins. */
export function toInvitationResponse(
  invitation: OrganizationInvitation,
): OrganizationInvitationResponse {
  const { id, email, role, locale, invitedBy } = invitation;
  return {
    id,
    email,
    role,
    locale,
    status: statusOf(invitation, new Date()),
    invitedBy,
    expiresAt: invitation.expiresAt.toISOString(),
    createdAt: invitation.createdAt.toISOString(),
  };
}

/** For whoever has the link. */
export function toInspected({
  invitation,
  organization,
  accountExists,
}: InspectedInvitation): InspectedInvitationResponse {
  return {
    organizationName: organization.name,
    invitedByName: invitation.invitedBy.name,
    email: invitation.email,
    role: invitation.role,
    status: statusOf(invitation, new Date()),
    expiresAt: invitation.expiresAt.toISOString(),
    accountExists,
  };
}
