import { Injectable } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import {
  DEFAULT_SETTINGS,
  type ServerAbilities,
  type SettingsState,
} from "../domain/organization-settings.js";
import { ServerSettings } from "./ports/server-settings.js";
import { SettingsRepository } from "./ports/settings.repository.js";

/** What counts in an organization: what its owners chose, within what the server can do. */
export type OrganizationPolicy = SettingsState &
  Pick<ServerAbilities, "groupCallsAvailable" | "recordingAvailable">;

/** The settings of an organization, also for other features and areas. A change counts at once, so nothing is remembered here. */
@Injectable()
export class OrganizationPolicies {
  constructor(
    private readonly settings: SettingsRepository,
    private readonly server: ServerSettings,
    private readonly uow: UnitOfWork,
  ) {}

  async of(organizationId: string): Promise<OrganizationPolicy> {
    const settings = await this.uow.runFor(organizationId, async () =>
      this.settings.find(organizationId),
    );
    return this.within(settings ?? DEFAULT_SETTINGS);
  }

  /** The server may take less now than when the owner chose. */
  within(settings: SettingsState): OrganizationPolicy {
    const { maxUploadSizeBytes, ...abilities } = this.server.abilities();
    return {
      ...settings,
      ...abilities,
      maxUploadSizeBytes: Math.min(
        settings.maxUploadSizeBytes,
        maxUploadSizeBytes,
      ),
    };
  }
}
