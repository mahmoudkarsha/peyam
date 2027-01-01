import type { ServerAbilities } from "../../domain/organization-settings.js";

/** What this server can do. */
export abstract class ServerSettings {
  abstract abilities(): ServerAbilities;
}
