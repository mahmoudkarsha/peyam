import { Injectable, Logger } from "@nestjs/common";
import { type AfterCommit, ChatLive } from "../../../shared/chat-live.js";
import { inParts } from "../../../shared/many-members.js";
import {
  type MessageResponse,
  peopleIn,
  type StoredMessage,
  toMessageResponse,
} from "../../../shared/message.js";
import type { PeopleById } from "../../../shared/person.js";
import {
  ChatPeople,
  ConversationAccess,
  hasManyMembers,
} from "../../conversations/index.js";
import { audienceOf, isForEverybody, type Reader } from "../domain/audience.js";

/** What is known of the conversation of a message. */
export interface MessagePlace {
  readonly memberCount: number;
  readonly newestMemberNumber: number;
}

/** What people hear of a message. */
type MessageNewsType = "MESSAGE_CREATED" | "MESSAGE_CHANGED";

/** Tells a conversation of a message. */
@Injectable()
export class MessageNews {
  private readonly logger = new Logger(MessageNews.name);

  constructor(
    private readonly access: ConversationAccess,
    private readonly people: ChatPeople,
    private readonly live: ChatLive,
  ) {}

  /**
   * Inside the transaction of the message. What it returns is called after it, and tells everybody who may read it, also the sender's other
   * devices.
   *
   * They are chosen here, while nobody can join or leave: who joins a moment later doesn't get a message from before. In a conversation with
   * very many members that takes too long for each message. It goes to whoever has entered the live conversation then, which new members do
   * only some time after they joined: a job lets them in.
   */
  async plan(
    organizationId: string,
    type: MessageNewsType,
    message: StoredMessage,
    { memberCount, newestMemberNumber }: MessagePlace,
  ): Promise<AfterCommit> {
    const people = await this.people.of(organizationId, peopleIn(message));
    const isForAll = isForEverybody(message, newestMemberNumber);
    if (hasManyMembers(memberCount) && isForAll) {
      const body = { message: toMessageResponse(message, 0, people) };
      return async () =>
        this.live.toConversation(organizationId, message.conversationId, {
          type,
          body,
        });
    }
    const readers = await this.access.members(message.conversationId);
    return async () =>
      this.tell(organizationId, type, formsOf(message, readers, people));
  }

  private async tell(
    organizationId: string,
    type: MessageNewsType,
    forms: readonly Form[],
  ): Promise<void> {
    try {
      for (const { userIds, message } of forms)
        for (const part of inParts(userIds))
          // oxlint-disable-next-line no-await-in-loop -- one part after the other
          await this.live.toPeople(organizationId, part, {
            type,
            body: { message },
          });
    } catch (error) {
      this.logger.warn(
        { err: error, type },
        "not everybody heard of a message",
      );
    }
  }
}

/** A message as some of the readers see it. */
interface Form {
  readonly userIds: readonly string[];
  readonly message: MessageResponse;
}

function formsOf(
  message: StoredMessage,
  readers: readonly Reader[],
  people: PeopleById,
): Form[] {
  const { whole, withoutQuote } = audienceOf(readers, message);
  return [
    { userIds: whole, message: toMessageResponse(message, 0, people) },
    {
      userIds: withoutQuote,
      message: toMessageResponse(message, message.number, people),
    },
  ];
}
