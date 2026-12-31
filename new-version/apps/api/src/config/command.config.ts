import { ConfigService } from "@nestjs/config";
import { type Env, validateEnv } from "./env.schema.js";

/** The settings for a command that runs without Nest. The same variables as the app, checked in the same way. */
export function commandSettings(): ConfigService<Env, true> {
  const settings = new ConfigService<Env, true>(validateEnv(process.env));
  // Otherwise a setting that the check left out, such as an empty line, comes back unchecked from the environment. Only
  // Nest's module has an option for it.
  settings["skipProcessEnv"] = true;
  return settings;
}
