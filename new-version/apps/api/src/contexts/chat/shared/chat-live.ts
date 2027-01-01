import { Injectable } from "@nestjs/common";
import { LiveConversations } from "@/shared/live/live-conversations.js";
import { type LiveExceptions, LiveSender } from "@/shared/live/live-sender.js";

/** A message to clients, as `contracts/asyncapi.yaml` describes it. */
export interface ChatNews {
  readonly type:
    | "MESSAGE_CREATED"
    | "MESSAGE_CHANGED"
    | "RECEIPT_CHANGED"
    | "CONVERSATION_CHANGED"
    | "CONVERSATION_REMOVED"
    | "TYPING_CHANGED"
    | "POKED";
  readonly body: object;
}

/** What is called after the transaction, and never fails: what it tells is saved, and who missed it asks for it. */
export type AfterCommit = () => Promise<void>;

/**
 * What the chat needs of the live connection (`shared/live`): telling people something, and who hears what is sent to a conversation. Every
 * call comes after the transaction, and none of them fails.
 */
export abstract class ChatLive {
  /** To all devices of these people. */
  abstract toPeople(
    organizationId: string,
    userIds: readonly string[],
    news: ChatNews,
  ): Promise<void>;

  /** To everybody who entered the conversation. */
  abstract toConversation(
    organizationId: string,
    conversationId: string,
    news: ChatNews,
    exceptions?: LiveExceptions,
  ): Promise<void>;

  abstract enter(
    organizationId: string,
    conversationId: string,
    userIds: readonly string[],
  ): Promise<void>;
  abstract leave(
    organizationId: string,
    conversationId: string,
    userIds: readonly string[],
  ): Promise<void>;
  /** The conversation is gone. */
  abstract close(organizationId: string, conversationId: string): Promise<void>;
}

/** Goes through Redis, to the clients of every copy. */
@Injectable()
export class RelayedChatLive extends ChatLive {
  constructor(
    private readonly sender: LiveSender,
    private readonly rooms: LiveConversations,
  ) {
    super();
  }

  async toPeople(
    organizationId: string,
    userIds: readonly string[],
    news: ChatNews,
  ): Promise<void> {
    await this.sender.toPeople(organizationId, userIds, news);
  }

  // oxlint-disable-next-line max-params -- the same as `LiveSender`
  async toConversation(
    organizationId: string,
    conversationId: string,
    news: ChatNews,
    exceptions?: LiveExceptions,
  ): Promise<void> {
    await this.sender.toConversation(
      organizationId,
      conversationId,
      news,
      exceptions,
    );
  }

  async enter(
    organizationId: string,
    conversationId: string,
    userIds: readonly string[],
  ): Promise<void> {
    await this.rooms.enter(organizationId, conversationId, userIds);
  }

  async leave(
    organizationId: string,
    conversationId: string,
    userIds: readonly string[],
  ): Promise<void> {
    await this.rooms.leave(organizationId, conversationId, userIds);
  }

  async close(organizationId: string, conversationId: string): Promise<void> {
    await this.rooms.close(organizationId, conversationId);
  }
}
