import { Injectable } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import type { MessageType } from "../../../shared/message.js";
import { type Person, personIn } from "../../../shared/person.js";
import {
  ChatPeople,
  ConversationAccess,
  type ConversationType,
} from "../../conversations/index.js";
import { MessageRepository } from "./ports/message.repository.js";

/** The longest beginning of a text in a notification. */
const SHOWN_CHARACTERS = 140;

/** What a notification about a message says. */
export interface MessageNotice {
  readonly conversationId: string;
  readonly conversationType: ConversationType;
  /** Missing in a direct conversation. */
  readonly conversationName?: string;
  readonly sender: Person;
  readonly type: MessageType;
  /** At most 140 characters. */
  readonly text?: string;
  /** Of a file without a text. The name of a voice message says nothing. */
  readonly fileName?: string;
}

/** What the notifications ask after `MessageSent`. */
@Injectable()
export class MessageNotices {
  constructor(
    private readonly messages: MessageRepository,
    private readonly access: ConversationAccess,
    private readonly people: ChatPeople,
    private readonly uow: UnitOfWork,
  ) {}

  /** Undefined when it was deleted meanwhile: then nobody is notified. */
  async of(
    organizationId: string,
    messageId: string,
  ): Promise<MessageNotice | undefined> {
    return this.uow.runFor(organizationId, async () => {
      const message = await this.messages.find(messageId);
      if (message === undefined || message.deletedAt !== undefined)
        return undefined;
      const { conversationId, senderUserId, type, text, file } = message;
      const place = await this.access.placeOf(conversationId);
      if (place === undefined) return undefined;
      const people = await this.people.of(organizationId, [senderUserId]);
      return {
        conversationId,
        conversationType: place.type,
        ...(place.name !== undefined && { conversationName: place.name }),
        sender: personIn(people, senderUserId),
        type,
        ...(text !== undefined && {
          text: Array.from(text).slice(0, SHOWN_CHARACTERS).join(""),
        }),
        ...(file !== undefined && type !== "VOICE" && { fileName: file.name }),
      };
    });
  }

  /**
   * Who is to be told, in the order of their IDs: everybody who may read it, without the sender. Whoever has read it already is left out.
   *
   * @param after - The last one of the part before.
   */
  async recipients(
    organizationId: string,
    messageId: string,
    { after, limit }: { readonly after?: string; readonly limit: number },
  ): Promise<{ userIds: string[]; next?: string }> {
    return this.uow.runFor(organizationId, async () => {
      const message = await this.messages.find(messageId);
      if (message === undefined) return { userIds: [] };
      const { conversationId, number, senderUserId } = message;
      const members = await this.access.members(conversationId, {
        after,
        limit,
      });
      const last = members.at(-1)?.userId;
      return {
        userIds: members
          .filter(
            ({ userId, readNumber }) =>
              userId !== senderUserId && readNumber < number,
          )
          .map(({ userId }) => userId),
        ...(members.length === limit && last !== undefined && { next: last }),
      };
    });
  }
}
