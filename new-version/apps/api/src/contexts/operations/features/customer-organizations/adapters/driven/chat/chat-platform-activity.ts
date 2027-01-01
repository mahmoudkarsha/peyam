import { Injectable, Logger } from "@nestjs/common";
import { MessageTotals } from "@/contexts/chat/index.js";
import { OrganizationsOfPlatform } from "@/contexts/organizations/index.js";
import { ConnectionRegister } from "@/shared/live/connections/connection-register.js";
import { PlatformActivity } from "../../../application/ports/platform-activity.js";

const AT_ONCE = 1000;

/** Asks the area `chat` for its sum, and the register of live connections. */
@Injectable()
export class ChatPlatformActivity extends PlatformActivity {
  private readonly logger = new Logger(ChatPlatformActivity.name);

  constructor(
    private readonly organizations: OrganizationsOfPlatform,
    private readonly messages: MessageTotals,
    private readonly register: ConnectionRegister,
  ) {
    super();
  }

  async online(): Promise<number | undefined> {
    try {
      return await this.register.countOnline();
    } catch (error) {
      this.logger.warn({ err: error }, "nobody knows who is online now");
      return undefined;
    }
  }

  async messagesSince(from: Date): Promise<number> {
    let total = 0;
    let after: string | undefined;
    do {
      // oxlint-disable-next-line no-await-in-loop -- one part after the other
      const ids = await this.organizations.idsInUse(after, AT_ONCE);
      // oxlint-disable-next-line no-await-in-loop
      total += await this.messages.since(ids, from);
      after = ids.length === AT_ONCE ? ids.at(-1) : undefined;
    } while (after !== undefined);
    return total;
  }
}
