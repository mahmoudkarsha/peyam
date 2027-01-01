import { createHmac } from "node:crypto";
import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { Env } from "@/config/env.schema.js";
import { type IceServer, Relay } from "../../../application/ports/relay.js";

/**
 * A login that coturn checks without asking anybody (`use-auth-secret`): the name says until when, and the password is its signature. SHA-1
 * is what coturn takes.
 */
@Injectable()
export class CoturnRelay extends Relay {
  constructor(private readonly config: ConfigService<Env, true>) {
    super();
  }

  loginFor(userId: string, expiresAt: Date): IceServer | undefined {
    const urls = this.config.get("TURN_URLS", { infer: true });
    if (urls === undefined) return undefined;
    const secret = this.config.getOrThrow("TURN_SECRET", { infer: true });
    const username = `${String(Math.floor(expiresAt.getTime() / 1000))}:${userId}`;
    return {
      urls: urls.split(","),
      username,
      credential: createHmac("sha1", secret).update(username).digest("base64"),
    };
  }
}
