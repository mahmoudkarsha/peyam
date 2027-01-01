import { Injectable, Logger } from "@nestjs/common";
import { MemberDirectory } from "@/contexts/organizations/index.js";
import { ConnectionRegister } from "@/shared/live/connections/connection-register.js";
import { MemberCrowd } from "../../../application/ports/member-crowd.js";

const AT_ONCE = 1000;

/** Takes the members from the area `organizations`, and who is connected from the register. */
@Injectable()
export class AreaMemberCrowd extends MemberCrowd {
  private readonly logger = new Logger(AreaMemberCrowd.name);

  constructor(
    private readonly members: MemberDirectory,
    private readonly register: ConnectionRegister,
  ) {
    super();
  }

  async count(
    organizationId: string,
  ): Promise<{ all: number; online: number }> {
    let all = 0;
    let online = 0;
    let after: string | undefined;
    do {
      // oxlint-disable-next-line no-await-in-loop -- one part after the other, so that a large organization needs little memory
      const ids = await this.members.idsOf(organizationId, {
        after,
        limit: AT_ONCE,
      });
      all += ids.length;
      // oxlint-disable-next-line no-await-in-loop
      online += await this.onlineAmong(organizationId, ids);
      after = ids.length === AT_ONCE ? ids.at(-1) : undefined;
    } while (after !== undefined);
    return { all, online };
  }

  private async onlineAmong(
    organizationId: string,
    userIds: readonly string[],
  ): Promise<number> {
    try {
      const presences = await this.register.presencesOf(
        organizationId,
        userIds,
      );
      return presences.filter(({ isOnline }) => isOnline).length;
    } catch (error) {
      this.logger.warn({ err: error }, "nobody counts as online at the moment");
      return 0;
    }
  }
}
