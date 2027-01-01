import { Injectable } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { OrganizationPlan } from "../../subscriptions/index.js";
import {
  DEFAULT_SETTINGS,
  type ServerAbilities,
  type SettingsState,
} from "../domain/organization-settings.js";
import { ServerSettings } from "./ports/server-settings.js";
import { SettingsRepository } from "./ports/settings.repository.js";

/** What counts in an organization: what its owners chose, within what the server can do and the plan has. */
export type OrganizationPolicy = SettingsState &
  Pick<ServerAbilities, "groupCallsAvailable" | "recordingAvailable"> & {
    /** The plan has ended. Changes are refused before any feature sees them. */
    readonly isReadOnly: boolean;
  };

/** The settings of an organization, also for other features and areas. A change counts at once, so nothing is remembered here. */
@Injectable()
export class OrganizationPolicies {
  constructor(
    private readonly settings: SettingsRepository,
    private readonly server: ServerSettings,
    private readonly plans: OrganizationPlan,
    private readonly uow: UnitOfWork,
  ) {}

  async of(organizationId: string): Promise<OrganizationPolicy> {
    return this.uow.runFor(organizationId, async () =>
      this.within(organizationId, await this.chosen(organizationId)),
    );
  }

  /** What the owners chose, whether it is possible now or not. */
  async chosen(organizationId: string): Promise<SettingsState> {
    return this.uow.runFor(
      organizationId,
      async () =>
        (await this.settings.find(organizationId)) ?? DEFAULT_SETTINGS,
    );
  }

  /** The server may take less now than when the owner chose, and the plan may have changed. */
  async within(
    organizationId: string,
    settings: SettingsState,
  ): Promise<OrganizationPolicy> {
    const { maxUploadSizeBytes, ...abilities } = this.server.abilities();
    const { limits, isReadOnly } = await this.plans.of(organizationId);
    return {
      ...settings,
      ...abilities,
      recordingEnabled: settings.recordingEnabled && limits.recording,
      recordingAvailable: abilities.recordingAvailable && limits.recording,
      maxUploadSizeBytes: Math.min(
        settings.maxUploadSizeBytes,
        maxUploadSizeBytes,
      ),
      isReadOnly,
    };
  }
}
