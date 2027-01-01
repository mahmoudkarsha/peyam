import type { MemberCaller } from "@/shared/authentication/caller.js";
import type { InvitedRole } from "../../domain/organization-invitation.js";

/** The members of an organization. The area `organizations` keeps them, and its rules. */
export abstract class OrganizationMembers {
  /** One change of the members, while nobody else changes them. In a transaction for the organization. */
  abstract change<Result>(
    organizationId: string,
    work: () => Promise<Result>,
  ): Promise<Result>;
  /** @throws ForbiddenError when the caller is no owner or admin any more. */
  abstract refuseWhoMayNotInvite(caller: MemberCaller): Promise<void>;
  /**
   * @throws DomainError with `MEMBER_EXISTS`, or `ACCOUNT_IN_OTHER_CUSTOMER`
   */
  abstract refuseNewcomer(organizationId: string, email: string): Promise<void>;
  abstract hasAddress(organizationId: string, email: string): Promise<boolean>;
  /** The open invitations changed: owners and admins hear of it. Inside `change`. */
  abstract invitationsChanged(organizationId: string): Promise<void>;
  /**
   * Inside `change`.
   *
   * @throws DomainError with `ACCOUNT_IN_OTHER_CUSTOMER`, also when another customer takes them in at the same moment.
   */
  abstract join(
    organizationId: string,
    userId: string,
    role: InvitedRole,
  ): Promise<void>;
}
