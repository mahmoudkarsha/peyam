import type { OrganizationPolicy } from "./organization-policies.js";

/** The settings, as the contract describes them: the same over HTTP and in `ORGANIZATION_SETTINGS_CHANGED`. */
export type OrganizationSettingsResponse = Omit<
  OrganizationPolicy,
  "recordingChangedAt"
> & { recordingChangedAt?: string };

/** Leaves out the time of a switch that never was. */
export function toSettingsResponse({
  recordingChangedAt,
  ...settings
}: OrganizationPolicy): OrganizationSettingsResponse {
  return {
    ...settings,
    ...(recordingChangedAt === undefined
      ? {}
      : { recordingChangedAt: recordingChangedAt.toISOString() }),
  };
}
