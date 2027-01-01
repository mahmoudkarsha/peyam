import { Injectable } from "@nestjs/common";
import { ConnectionRegister } from "@/shared/live/connections/connection-register.js";
import { OnlinePeople } from "../../../application/ports/online-people.js";

/** Asks the register of live connections. */
@Injectable()
export class RegisterOnlinePeople extends OnlinePeople {
  constructor(private readonly register: ConnectionRegister) {
    super();
  }

  async offlineAmong(
    organizationId: string,
    userIds: readonly string[],
  ): Promise<string[]> {
    const presences = await this.register.presencesOf(organizationId, userIds);
    return userIds.filter((_, at) => presences[at]?.isOnline !== true);
  }
}
