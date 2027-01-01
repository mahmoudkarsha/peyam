import type { OrganizationPolicy } from "../../../application/organization-policies.js";

/** The settings, as the contract describes them. */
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
