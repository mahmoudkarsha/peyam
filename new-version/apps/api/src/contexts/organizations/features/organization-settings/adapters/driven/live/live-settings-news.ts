import { Injectable } from "@nestjs/common";
import { LiveSender } from "@/shared/live/live-sender.js";
import { SettingsNews } from "../../../application/ports/settings-news.js";
import type { OrganizationSettingsResponse } from "../../../application/settings-response.js";

/** Sends the settings over the live connections. Every member may read them. */
@Injectable()
export class LiveSettingsNews extends SettingsNews {
  constructor(private readonly live: LiveSender) {
    super();
  }

  async changed(
    organizationId: string,
    settings: OrganizationSettingsResponse,
  ): Promise<void> {
    await this.live.toOrganization(organizationId, {
      type: "ORGANIZATION_SETTINGS_CHANGED",
      body: { settings },
    });
  }
}
