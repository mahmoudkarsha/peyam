import type { OrganizationSettingsResponse } from "../settings-response.js";

/** The way to everybody of an organization who is connected. */
export abstract class SettingsNews {
  /** After the transaction. It never fails: whoever was away reads the settings when they come back. */
  abstract changed(
    organizationId: string,
    settings: OrganizationSettingsResponse,
  ): Promise<void>;
}
