import { randomUUID, randomUUIDv7 } from "node:crypto";
import { Injectable } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import type { AfterCommit } from "../../../shared/chat-live.js";
import type { MessageCall, StoredMessage } from "../../../shared/message.js";
import { ConversationAccess } from "../../conversations/index.js";
import { MessageNews } from "./message-news.js";
import { MessageRepository } from "./ports/message.repository.js";

/** A call that ended. */
export interface EndedCall {
  readonly organizationId: string;
  readonly conversationId: string;
  /** Who started it: the sender of the message. */
  readonly callerUserId: string;
  readonly call: MessageCall;
}

/**
 * What the area `calls` writes into a conversation. Call it after your own transaction, because it tells people at once. Done again for the same
 * call, it changes nothing.
 */
@Injectable()
export class CallMessages {
  constructor(
    private readonly messages: MessageRepository,
    private readonly access: ConversationAccess,
    private readonly news: MessageNews,
    private readonly uow: UnitOfWork,
  ) {}

  /** Writes the message about a call. Nothing when the conversation was deleted. It notifies nobody. */
  async write({
    organizationId,
    conversationId,
    callerUserId,
    call,
  }: EndedCall): Promise<void> {
    const tell = await this.uow.runFor(organizationId, async () => {
      const place = await this.access.holdWithoutMember(conversationId);
      if (place === undefined) return undefined;
      if ((await this.messages.findByCall(call.callId)) !== undefined)
        return undefined;
      const createdAt = new Date();
      const id = randomUUIDv7();
      await this.messages.add({
        id,
        clientMessageId: randomUUID(),
        conversationId,
        number: await this.access.takeNumber(conversationId, createdAt),
        senderUserId: callerUserId,
        type: "CALL",
        call,
        createdAt,
      });
      // The server wrote it: what the caller hasn't seen stays unread.
      await this.access.raiseWhoIsUpToDate(conversationId, callerUserId);
      return this.news.plan(
        organizationId,
        "MESSAGE_CREATED",
        await this.find(id),
        place,
      );
    });
    await tell?.();
  }

  /** The recording of a call is ready. Everybody in the conversation sees that there was one, and never reaches it from there. */
  async markRecorded(organizationId: string, callId: string): Promise<void> {
    const tell = await this.uow.runFor(
      organizationId,
      async (): Promise<AfterCommit | undefined> => {
        const found = await this.messages.findByCall(callId);
        if (found === undefined) return undefined;
        const { id, conversationId } = found;
        const place = await this.access.holdWithoutMember(conversationId);
        const before = await this.find(id);
        if (place === undefined || before.call?.recorded === true)
          return undefined;
        await this.messages.markRecorded(id, new Date());
        await this.access.touch(conversationId);
        return this.news.plan(
          organizationId,
          "MESSAGE_CHANGED",
          await this.find(id),
          place,
        );
      },
    );
    await tell?.();
  }

  private async find(messageId: string): Promise<StoredMessage> {
    const message = await this.messages.find(messageId);
    if (message === undefined) throw new Error("The message isn't stored");
    return message;
  }
}
