import { Injectable } from "@nestjs/common";
import type { LivePerson } from "./live-message.js";
import { LiveRelay } from "./relay/live-relay.js";

/** The conversations that somebody is in. Asked once for each new connection. */
export type FindConversations = (
  person: LivePerson,
) => Promise<readonly string[]>;

/**
 * Who is in the room of a conversation. The feature that knows the conversations says it for a new connection, and tells every change after
 * its transaction. That never fails: when Redis is away, everybody of the organization connects again afterwards.
 */
@Injectable()
export class LiveConversations {
  private find: FindConversations | undefined;

  constructor(private readonly relay: LiveRelay) {}

  /** Called once, in `onModuleInit` of the feature that keeps them. */
  findWith(find: FindConversations): void {
    this.find = find;
  }

  async of(person: LivePerson): Promise<readonly string[]> {
    return this.find?.(person) ?? [];
  }

  /**
   * From now on, these people get what is sent to the conversation.
   */
  async enter(
    organizationId: string,
    conversationId: string,
    userIds: readonly string[],
  ): Promise<void> {
    await this.relay.orderFor(organizationId, {
      kind: "ENTER",
      organizationId,
      conversationId,
      userIds,
    });
  }

  /**
   * From now on, these people get nothing of the conversation any more.
   */
  async leave(
    organizationId: string,
    conversationId: string,
    userIds: readonly string[],
  ): Promise<void> {
    await this.relay.orderFor(organizationId, {
      kind: "LEAVE",
      organizationId,
      conversationId,
      userIds,
    });
  }

  /**
   * The conversation is gone: nobody gets anything of it any more.
   */
  async close(organizationId: string, conversationId: string): Promise<void> {
    await this.relay.orderFor(organizationId, {
      kind: "CLOSE",
      organizationId,
      conversationId,
    });
  }
}
