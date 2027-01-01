import { Injectable } from "@nestjs/common";
import type { MemberCaller } from "@/shared/authentication/caller.js";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { storableText } from "@/shared/storable-text/storable-text.js";
import type { AfterCommit } from "../../../shared/chat-live.js";
import {
  type MessageResponse,
  peopleIn,
  type StoredMessage,
  toMessageResponse,
} from "../../../shared/message.js";
import { ReadyFiles } from "../../../shared/ready-files.js";
import { LIMITS, SendingLimits } from "../../../shared/sending-limits.js";
import {
  ChatPeople,
  ConversationAccess,
  ConversationNotFoundError,
  type Membership,
} from "../../conversations/index.js";
import { MessageNotFoundError } from "../domain/message.errors.js";
import {
  assertHasText,
  assertMayDelete,
  assertMayEdit,
} from "../domain/message-rules.js";
import { MessageNews } from "./message-news.js";
import { MessageRepository } from "./ports/message.repository.js";

/** Which messages somebody wants. */
export interface HistoryRange {
  readonly beforeNumber?: number | undefined;
  readonly afterNumber?: number | undefined;
  readonly limit: number;
}

/** A part of a conversation, the lowest number first. */
export interface MessageHistory {
  items: MessageResponse[];
  /** There are more in the direction that was asked for. */
  hasMore: boolean;
}

/** Shows, edits and deletes messages. Nobody reaches one from before they joined. */
@Injectable()
export class MessageService {
  // oxlint-disable-next-line max-params -- Nest gives each by itself
  constructor(
    private readonly messages: MessageRepository,
    private readonly access: ConversationAccess,
    private readonly people: ChatPeople,
    private readonly files: ReadyFiles,
    private readonly news: MessageNews,
    private readonly limits: SendingLimits,
    private readonly uow: UnitOfWork,
  ) {}

  /**
   * The newest, or those next to a number. With both numbers: those between, from the lower end.
   *
   * @throws ConversationNotFoundError
   */
  async list(
    { id, organizationId }: MemberCaller,
    conversationId: string,
    { limit, ...range }: HistoryRange,
  ): Promise<MessageHistory> {
    return this.uow.runFor(organizationId, async () => {
      const { joinedNumber } = await this.access.find(conversationId, id);
      const found = await this.messages.history(conversationId, {
        ...range,
        joinedNumber,
        limit: limit + 1,
      });
      const items = found
        .slice(0, limit)
        .toSorted((one, other) => one.number - other.number);
      const people = await this.people.of(
        organizationId,
        items.flatMap(peopleIn),
      );
      return {
        items: items.map((message) =>
          toMessageResponse(message, joinedNumber, people),
        ),
        hasMore: found.length > limit,
      };
    });
  }

  /**
   * @throws RateLimitedError
   * @throws MessageNotFoundError
   * @throws ForbiddenError when somebody else wrote it.
   * @throws MessageNotEditableError
   */
  async edit(
    { id, organizationId }: MemberCaller,
    messageId: string,
    sent: string,
  ): Promise<MessageResponse> {
    await this.limits.take(LIMITS.changeMessage, id);
    const { message, tell } = await this.uow.runFor(
      organizationId,
      async () => {
        const held = await this.hold(messageId, id);
        assertMayEdit(held.message, id);
        const text = storableText(sent);
        assertHasText(text);
        const isNew = text !== held.message.text;
        if (isNew) await this.messages.setText(messageId, text, new Date());
        const changed = isNew ? await this.reload(messageId) : held.message;
        return {
          message: await this.show(organizationId, held.own, changed),
          tell: isNew
            ? await this.changed(organizationId, held.own, changed)
            : undefined,
        };
      },
    );
    await tell?.();
    return message;
  }

  /**
   * Its text and its file are gone for good, and its number stays. Again, it changes nothing.
   *
   * @throws RateLimitedError
   * @throws MessageNotFoundError
   * @throws ForbiddenError when somebody else wrote it and the caller isn't an admin of the group.
   */
  async delete(
    { id, organizationId }: MemberCaller,
    messageId: string,
  ): Promise<void> {
    await this.limits.take(LIMITS.changeMessage, id);
    const tell = await this.uow.runFor(organizationId, async () => {
      const { own, message } = await this.hold(messageId, id);
      assertMayDelete(message, own);
      if (message.deletedAt !== undefined) return undefined;
      await this.messages.empty(messageId, new Date());
      const { file } = message;
      // The same file can be in several messages.
      if (file !== undefined && !(await this.messages.isFileUsed(file.id)))
        await this.files.release(organizationId, [file.id]);
      return this.changed(organizationId, own, await this.reload(messageId));
    });
    await tell?.();
  }

  /** The message as it is while nobody else changes anything in its conversation. */
  private async hold(
    messageId: string,
    userId: string,
  ): Promise<{ own: Membership; message: StoredMessage }> {
    const found = await this.messages.find(messageId);
    if (found === undefined) throw new MessageNotFoundError();
    const own = await this.access
      .hold(found.conversationId, userId)
      .catch((error: unknown) => {
        // Nobody hears that there is one in a conversation of others.
        throw error instanceof ConversationNotFoundError
          ? new MessageNotFoundError()
          : error;
      });
    if (found.number <= own.joinedNumber) throw new MessageNotFoundError();
    return { own, message: await this.reload(messageId) };
  }

  private async reload(messageId: string): Promise<StoredMessage> {
    const message = await this.messages.find(messageId);
    if (message === undefined) throw new MessageNotFoundError();
    return message;
  }

  private async changed(
    organizationId: string,
    own: Membership,
    message: StoredMessage,
  ): Promise<AfterCommit> {
    await this.access.touch(own.conversationId);
    return this.news.plan(organizationId, "MESSAGE_CHANGED", message, own);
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
