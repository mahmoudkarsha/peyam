import { randomUUIDv7 } from "node:crypto";
import { Injectable } from "@nestjs/common";
import type { MemberCaller } from "@/shared/authentication/caller.js";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { EventPublisher } from "@/shared/events/event-publisher.js";
import { storableText } from "@/shared/storable-text/storable-text.js";

import { MessageSent } from "../../../shared/integration-events.js";
import {
  type MessageFile,
  type MessageResponse,
  type NewMessageType,
  peopleIn,
  type StoredMessage,
  toMessageResponse,
} from "../../../shared/message.js";

import {
  ChatPeople,
  ConversationAccess,
  type Membership,
} from "../../conversations/index.js";
import { FileUses } from "../../files/index.js";
import {
  MessageClientIdTakenError,
  MessageQuoteNotFoundError,
} from "../domain/message.errors.js";
import { assertFits, assertMayWrite } from "../domain/message-rules.js";
import { MessageNews } from "./message-news.js";
import { MessageRepository } from "./ports/message.repository.js";

/** What somebody sends. */
export interface MessageValues {
  readonly clientMessageId: string;
  readonly type: NewMessageType;
  readonly text?: string | undefined;
  readonly fileId?: string | undefined;
  readonly replyToMessageId?: string | undefined;
}

/** Takes what people write. The same over HTTP and over the live connection. */
@Injectable()
export class MessageSending {
  // oxlint-disable-next-line max-params -- Nest gives each by itself
  constructor(
    private readonly messages: MessageRepository,
    private readonly access: ConversationAccess,
    private readonly people: ChatPeople,
    private readonly files: FileUses,
    private readonly news: MessageNews,

    private readonly events: EventPublisher,
    private readonly uow: UnitOfWork,
  ) {}

  /**
   * Stores it with the next number. Sent again with the same `clientMessageId`, it is the stored message, and nobody is told again.
   *
   * @throws ConversationNotFoundError
   * @throws ValidationFailedError when the text or the file doesn't fit the type.
   * @throws MessageClientIdTakenError when it is the ID of somebody else's message, or of one in another conversation.
   * @throws ConversationReadOnlyError for a member of a channel.
   * @throws MessageQuoteNotFoundError
   * @throws FileNotUsableError and others of {@link FileUses.take}.
   */
  async send(
    { id, organizationId }: MemberCaller,
    conversationId: string,
    sent: MessageValues,
  ): Promise<MessageResponse> {
    const { message, tell } = await this.uow.runFor(
      organizationId,
      async () => {
        const own = await this.access.hold(conversationId, id);
        const values = {
          ...sent,
          ...(sent.text !== undefined && { text: storableText(sent.text) }),
        };
        assertFits(values);
        const before = await this.messages.findByClientId(
          values.clientMessageId,
        );
        if (before !== undefined)
          return {
            message: await this.again(organizationId, own, before),
            tell: undefined,
          };
        assertMayWrite(own);
        const stored = await this.store(organizationId, own, values);
        await this.events.publishReliably([
          new MessageSent(organizationId, conversationId, stored.id),
        ]);
        return {
          message: await this.show(organizationId, own, stored),
          tell: await this.news.plan(
            organizationId,
            "MESSAGE_CREATED",
            stored,
            own,
          ),
        };
      },
    );
    await tell?.();
    return message;
  }

  private async again(
    organizationId: string,
    own: Membership,
    message: StoredMessage,
  ): Promise<MessageResponse> {
    const isTheSame =
      message.senderUserId === own.userId &&
      message.conversationId === own.conversationId &&
      message.number > own.joinedNumber;
    if (!isTheSame) throw new MessageClientIdTakenError();
    return this.show(organizationId, own, message);
  }

  private async store(
    organizationId: string,
    own: Membership,
    { clientMessageId, type, text, fileId, replyToMessageId }: MessageValues,
  ): Promise<StoredMessage> {
    const { conversationId, userId } = own;
    const replyToNumber =
      replyToMessageId === undefined
        ? undefined
        : await this.numberOfQuoted(own, replyToMessageId);
    const file =
      fileId === undefined
        ? undefined
        : fileOf(
            await this.files.take(
              { organizationId, userId },
              fileId,
              "MESSAGE",
            ),
          );
    const createdAt = new Date();
    const number = await this.access.takeNumber(conversationId, createdAt);
    const id = randomUUIDv7();
    const isNew = await this.messages.add({
      id,
      clientMessageId,
      conversationId,
      number,
      senderUserId: userId,
      type,
      text,
      file,
      replyToNumber,
      createdAt,
    });
    // At the same moment in another conversation. The number goes back with the transaction.
    if (!isNew) throw new MessageClientIdTakenError();
    // Whoever writes has read what is there.
    await this.access.raise(conversationId, userId, {
      deliveredNumber: number,
      readNumber: number,
    });
    const message = await this.messages.find(id);
    if (message === undefined) throw new Error("The message isn't stored");
    return message;
  }

  private async numberOfQuoted(
    { conversationId, joinedNumber }: Membership,
    messageId: string,
  ): Promise<number> {
    const quoted = await this.messages.find(messageId);
    if (
      quoted === undefined ||
      quoted.conversationId !== conversationId ||
      quoted.number <= joinedNumber
    )
      throw new MessageQuoteNotFoundError();
    return quoted.number;
  }

  private async show(
    organizationId: string,
    { joinedNumber }: Membership,
    message: StoredMessage,
  ): Promise<MessageResponse> {
    const people = await this.people.of(organizationId, peopleIn(message));
    return toMessageResponse(message, joinedNumber, people);
  }
}

/** What a message keeps of its file. */
function fileOf({
  id,
  name,
  contentType,
  sizeBytes,
}: MessageFile): MessageFile {
  return { id, name, contentType, sizeBytes };
}
