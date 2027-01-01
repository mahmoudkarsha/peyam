import { Injectable } from "@nestjs/common";
import {
  MemberDirectory,
  OrganizationPolicies,
} from "@/contexts/organizations/index.js";
import { OrganizationFacts } from "../../../application/ports/organization-facts.js";

/** Asks the area `organizations`. */
@Injectable()
export class AreaOrganizationFacts extends OrganizationFacts {
  constructor(
    private readonly members: MemberDirectory,
    private readonly policies: OrganizationPolicies,
  ) {
    super();
  }

  async nameOf(organizationId: string): Promise<string | undefined> {
    return this.members.organizationName(organizationId);
  }

  async recordingChangedAt(organizationId: string): Promise<Date | undefined> {
    return (await this.policies.of(organizationId)).recordingChangedAt;
  }

  async membersAfter(
    organizationId: string,
    userId: string | undefined,
    limit: number,
  ): Promise<string[]> {
    return this.members.idsOf(organizationId, { after: userId, limit });
  }
}
