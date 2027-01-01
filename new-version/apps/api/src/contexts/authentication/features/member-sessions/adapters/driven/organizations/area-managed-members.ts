import { Injectable } from "@nestjs/common";
import {
  Memberships,
  OrganizationPolicies,
} from "@/contexts/organizations/index.js";
import type { MemberCaller } from "@/shared/authentication/caller.js";
import { ForbiddenError } from "@/shared/errors/shared-errors.js";
import { ManagedMembers } from "../../../application/ports/managed-members.js";

/** Asks the area `organizations`. */
@Injectable()
export class AreaManagedMembers extends ManagedMembers {
  constructor(
    private readonly memberships: Memberships,
    private readonly policies: OrganizationPolicies,
  ) {
    super();
  }

  async refuseWhoIsNotManaged(
    caller: MemberCaller,
    userId: string,
  ): Promise<void> {
    await this.memberships.findManaged(caller, userId);
  }

  async refuseWhoDoesNotManage(caller: MemberCaller): Promise<void> {
    if ((await this.memberships.roleOfCaller(caller)) === "MEMBER")
      throw new ForbiddenError();
  }

  async hasSingleDevice(organizationId: string): Promise<boolean> {
    return (await this.policies.of(organizationId)).singleDevice;
  }
}
