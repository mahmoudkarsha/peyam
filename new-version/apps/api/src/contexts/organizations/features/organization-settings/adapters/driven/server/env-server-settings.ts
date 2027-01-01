import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { Env } from "@/config/env.schema.js";
import { ServerSettings } from "../../../application/ports/server-settings.js";
import type { ServerAbilities } from "../../../domain/organization-settings.js";

const MIB = 1024 * 1024;

/** `LIVEKIT_URL`, `EGRESS_ENABLED` and `MAX_UPLOAD_MIB`. */
@Injectable()
export class EnvServerSettings extends ServerSettings {
  constructor(private readonly config: ConfigService<Env, true>) {
    super();
  }

  abilities(): ServerAbilities {
    const hasMediaServer =
      this.config.get("LIVEKIT_URL", { infer: true }) !== undefined;
    return {
      groupCallsAvailable: hasMediaServer,
      // The recorder joins a call of the media server.
      recordingAvailable:
        hasMediaServer && this.config.get("EGRESS_ENABLED", { infer: true }),
      maxUploadSizeBytes:
        this.config.get("MAX_UPLOAD_MIB", { infer: true }) * MIB,
    };
  }
}
