import { Injectable, Logger } from "@nestjs/common";
import { ConnectionRegister } from "@/shared/live/connections/connection-register.js";
import {
  type Presence,
  Presences,
} from "../../../application/ports/presences.js";

/** Reads it from the register of live connections, which is in Redis. A list of people works without it. */
@Injectable()
export class RegisterPresences extends Presences {
  private readonly logger = new Logger(RegisterPresences.name);

  constructor(private readonly register: ConnectionRegister) {
    super();
  }

  async of(
    organizationId: string,
    userIds: readonly string[],
  ): Promise<readonly Presence[]> {
    try {
      return await this.register.presencesOf(organizationId, userIds);
    } catch (error) {
      this.logger.warn({ err: error }, "nobody knows who is online now");
      return userIds.map(() => ({ isOnline: false }));
    }
  }
}
