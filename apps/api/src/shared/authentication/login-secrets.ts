import type { ConfigService } from "@nestjs/config";
import type { Env } from "@/config/env.schema.js";

/** One value of a secret that was changed. */
export interface NumberedSecret {
  readonly version: number;
  readonly value: string;
}

/** What signs the logins and locks the second factors. */
export interface LoginSecrets {
  /** Signs everything new. */
  readonly current: string;
  /** The first value there was: it still opens what it locked. */
  readonly first: string;
  /** Every later value, the newest first. Empty until the secret is changed for the first time. */
  readonly later: readonly NumberedSecret[];
}

/** Reads `BETTER_AUTH_SECRET`, and `BETTER_AUTH_SECRETS` once it was changed. */
export function loginSecretsIn(config: ConfigService<Env, true>): LoginSecrets {
  const first = config.get("BETTER_AUTH_SECRET", { infer: true });
  const list = config.get("BETTER_AUTH_SECRETS", { infer: true });
  const later = (list?.split(",") ?? []).map((entry) => {
    const end = entry.indexOf(":");
    return {
      version: Number(entry.slice(0, end)),
      value: entry.slice(end + 1),
    };
  });
  return { current: later[0]?.value ?? first, first, later };
}
