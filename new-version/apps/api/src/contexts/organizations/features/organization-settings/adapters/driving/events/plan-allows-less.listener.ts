import { Injectable } from "@nestjs/common";
import { ListensTo } from "@/shared/events/listens-to.js";
import { PlanAllowsLess } from "../../../../../shared/integration-events.js";
import { OrganizationSettingsService } from "../../../application/organization-settings.service.js";

/** Switches off what the plan doesn't have any more. */
@Injectable()
export class PlanAllowsLessListener {
  constructor(private readonly settings: OrganizationSettingsService) {}

  @ListensTo(PlanAllowsLess)
  async follow({ organizationId }: PlanAllowsLess): Promise<void> {
    await this.settings.followPlan(organizationId);
  }
}
