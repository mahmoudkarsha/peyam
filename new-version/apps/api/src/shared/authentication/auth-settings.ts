import type { ConfigService } from "@nestjs/config";
import type { Env } from "@/config/env.schema.js";
import type { AuthSettings } from "./auth.js";
import { loginSecretsIn } from "./login-secrets.js";

type Config = ConfigService<Env, true>;

/** The addresses of our web apps, which may change something with a user's cookie (OPS-01e). */
export function ourOriginsIn(config: Config): readonly string[] {
  return [
    config.get("WEB_ORIGIN", { infer: true }),
    config.get("OPERATIONS_CONSOLE_ORIGIN", { infer: true }),
  ];
}

/** What the login needs from the environment. */
export function authSettingsIn(
  config: Config,
): Omit<AuthSettings, "pool" | "libraryPool" | "mail" | "features" | "limits"> {
  return {
    platformName: config.get("PLATFORM_NAME", { infer: true }),
    publicUrl: config.get("PUBLIC_URL", { infer: true }),
    ourOrigins: ourOriginsIn(config),
    secrets: loginSecretsIn(config),
    securityEventsKey: config.get("SECURITY_EVENTS_KEY", { infer: true }),
  };
}
