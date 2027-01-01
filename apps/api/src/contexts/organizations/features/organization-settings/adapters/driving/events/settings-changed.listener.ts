import { Injectable } from "@nestjs/common";
import { ListensTo } from "@/shared/events/listens-to.js";
import { OrganizationSettingsChanged } from "../../../../../shared/integration-events.js";
import { OrganizationSettingsService } from "../../../application/organization-settings.service.js";

/** Everybody who is connected sees the new settings at once. */
@Injectable()
export class SettingsChangedListener {
  constructor(private readonly settings: OrganizationSettingsService) {}

  @ListensTo(OrganizationSettingsChanged)
  async tell({ organizationId }: OrganizationSettingsChanged): Promise<void> {
    await this.settings.tellEverybody(organizationId);
  }
}
