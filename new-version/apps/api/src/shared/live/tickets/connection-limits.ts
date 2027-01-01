import type { ConfigService } from "@nestjs/config";
import type { Env } from "@/config/env.schema.js";
import type { ConnectionLimits } from "../connections/connection-register.js";

/** Of one person, over all devices (`contracts/asyncapi.yaml`). */
const OF_PERSON = 10;

/** How many connections may be open at once. */
export function connectionLimitsIn(
  config: ConfigService<Env, true>,
): ConnectionLimits {
  return {
    ofPerson: OF_PERSON,
    ofOrganization: config.get("LIVE_CONNECTIONS_PER_ORGANIZATION", {
      infer: true,
    }),
  };
}
