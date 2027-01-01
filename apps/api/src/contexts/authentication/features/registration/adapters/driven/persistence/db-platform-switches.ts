import { Inject, Injectable } from "@nestjs/common";
import type { Pool } from "pg";
import { AUTH_POOL } from "@/shared/authentication/auth.js";
import { isOn } from "@/shared/authentication/switches.js";
import {
  PlatformSwitches,
  type SignUpSwitches,
} from "../../../application/ports/platform-switches.js";

/** Reads the switches as the door of the login reads them. */
@Injectable()
export class DbPlatformSwitches extends PlatformSwitches {
  constructor(@Inject(AUTH_POOL) private readonly pool: Pool) {
    super();
  }

  async signUp(): Promise<SignUpSwitches> {
    return { registrationEnabled: await isOn(this.pool, "registration") };
  }
}
