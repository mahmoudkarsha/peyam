import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { Env } from "@/config/env.schema.js";
import {
  type Contact,
  ContactSettings,
} from "../../../application/ports/contact.js";

/** `CONTACT_EMAIL` and `CONTACT_PHONE`. */
@Injectable()
export class EnvContactSettings extends ContactSettings {
  constructor(private readonly config: ConfigService<Env, true>) {
    super();
  }

  get(): Contact {
    return {
      email: this.config.get("CONTACT_EMAIL", { infer: true }),
      phone: this.config.get("CONTACT_PHONE", { infer: true }),
    };
  }
}
