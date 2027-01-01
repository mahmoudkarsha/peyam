import { Injectable } from "@nestjs/common";
import { ConnectionRegister } from "@/shared/live/connections/connection-register.js";
import { LiveUnavailableError } from "@/shared/live/live.errors.js";
import {
  type Presence,
  PresenceBoard,
} from "../../../application/ports/presence-board.js";

/** Reads it from the register of live connections. */
@Injectable()
export class RegisterPresenceBoard extends PresenceBoard {
  constructor(private readonly register: ConnectionRegister) {
    super();
  }

  async of(
    organizationId: string,
    userIds: readonly string[],
  ): Promise<Presence[]> {
    const found = await this.register
      .presencesOf(organizationId, userIds)
      .catch((error: unknown) => {
        throw new LiveUnavailableError({ cause: error });
      });
    return found.map((presence, at) => ({
      userId: userIds[at] ?? "",
      ...presence,
    }));
  }

  async forget(organizationId: string): Promise<boolean> {
    return this.register.forgetOrganization(organizationId);
  }
}
