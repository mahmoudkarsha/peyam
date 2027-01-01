import { Injectable } from "@nestjs/common";
import { Memberships } from "@/contexts/organizations/index.js";
import type { MemberCaller } from "@/shared/authentication/caller.js";
import { ForbiddenError } from "@/shared/errors/shared-errors.js";
import { OrganizationMembers } from "../../../application/ports/organization-members.js";
import type { InvitedRole } from "../../../domain/organization-invitation.js";

/** Asks the area `organizations`. */
@Injectable()
export class AreaOrganizationMembers extends OrganizationMembers {
  constructor(private readonly memberships: Memberships) {
    super();
  }

  async change<Result>(
    organizationId: string,
    work: () => Promise<Result>,
  ): Promise<Result> {
    return this.memberships.change(organizationId, work);
  }

  async refuseWhoMayNotInvite(caller: MemberCaller): Promise<void> {
    if ((await this.memberships.roleOfCaller(caller)) === "MEMBER")
      throw new ForbiddenError();
  }

  async refuseNewcomer(organizationId: string, email: string): Promise<void> {
    await this.memberships.refuseNewcomer(organizationId, email);
  }

  async hasAddress(organizationId: string, email: string): Promise<boolean> {
    return this.memberships.hasAddress(organizationId, email);
  }

  async invitationsChanged(organizationId: string): Promise<void> {
    await this.memberships.invitationsChanged(organizationId);
  }

  async join(
    organizationId: string,
    userId: string,
    role: InvitedRole,
  ): Promise<void> {
    await this.memberships.join({ organizationId, userId, role });
  }
}
