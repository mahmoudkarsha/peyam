import { Injectable, Logger } from "@nestjs/common";
import { ConnectionRegister } from "@/shared/live/connections/connection-register.js";
import { LiveSender } from "@/shared/live/live-sender.js";
import {
  CallClients,
  type ClientConnection,
  type ClientMessage,
  type Device,
} from "../../../application/ports/call-clients.js";

/** Over the live connection. */
@Injectable()
export class LiveCallClients extends CallClients {
  private readonly logger = new Logger(LiveCallClients.name);

  constructor(
    private readonly live: LiveSender,
    private readonly register: ConnectionRegister,
  ) {
    super();
  }

  async toPeople(
    organizationId: string,
    userIds: readonly string[],
    message: ClientMessage,
    except?: Device,
  ): Promise<void> {
    await this.live.toPeople(organizationId, userIds, message, {
      exceptConnectionId: except?.connectionId,
      exceptSessionId: except?.sessionId,
    });
  }

  async toConversation(
    organizationId: string,
    conversationId: string,
    message: ClientMessage,
  ): Promise<void> {
    await this.live.toConversation(organizationId, conversationId, message);
  }

  async toOrganization(
    organizationId: string,
    message: ClientMessage,
  ): Promise<void> {
    await this.live.toOrganization(organizationId, message);
  }

  async toConnection(
    organizationId: string,
    { connectionId }: ClientConnection,
    message: ClientMessage,
  ): Promise<void> {
    await this.live.toConnection(organizationId, connectionId, message);
  }

  async isOpen(
    organizationId: string,
    { userId, connectionId }: ClientConnection,
  ): Promise<boolean> {
    try {
      return await this.register.isOpen({
        id: connectionId,
        organizationId,
        userId,
      });
    } catch (error) {
      // No call ends because Redis is away for a moment.
      this.logger.warn({ err: error }, "nobody knows if a connection is open");
      return true;
    }
  }
}
