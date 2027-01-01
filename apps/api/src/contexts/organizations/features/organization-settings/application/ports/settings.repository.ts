import type { SettingsState } from "../../domain/organization-settings.js";

/** Keeps the settings of organizations. Every call is inside `runFor(organizationId, …)`. */
export abstract class SettingsRepository {
  /** Makes everybody else who changes them wait until the transaction ends. */
  abstract lock(organizationId: string): Promise<void>;
  /** Missing until an owner changes something. */
  abstract find(organizationId: string): Promise<SettingsState | undefined>;
  abstract save(organizationId: string, settings: SettingsState): Promise<void>;
}
