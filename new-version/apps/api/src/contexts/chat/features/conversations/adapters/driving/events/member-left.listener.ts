import { Injectable } from "@nestjs/common";
import { MemberLeft } from "@/contexts/organizations/index.js";
import { ListensTo } from "@/shared/events/listens-to.js";
import { LeavingOrganization } from "../../../application/leaving-organization.js";

/** Whoever leaves the organization leaves its groups too. */
@Injectable()
export class MemberLeftListener {
  constructor(private readonly leaving: LeavingOrganization) {}

  @ListensTo(MemberLeft)
  async handle({ organizationId, userId, leftAt }: MemberLeft): Promise<void> {
    await this.leaving.leaveLater(organizationId, userId, leftAt);
  }
}
