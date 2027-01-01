import { Injectable } from "@nestjs/common";
import type { MemberCaller } from "@/shared/authentication/caller.js";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { ChangeClock } from "../../../shared/change-clock.js";
import {
  type ChangePosition,
  readChangeCursor,
  writeChangeCursor,
} from "../../../shared/change-cursor.js";
import {
  type MessageResponse,
  peopleIn,
  toMessageResponse,
} from "../../../shared/message.js";
import {
  ChatPeople,
  type ConversationResponse,
  ConversationViews,
} from "../../conversations/index.js";
import {
  type ChangeWindow,
  cursorAfter,
  windowOf,
} from "../domain/change-window.js";
import {
  type ChangedMessage,
  type ChangeQuery,
  ChangeRepository,
} from "./ports/change.repository.js";

/** What happened since a cursor, as the contract describes it. */
export interface ChangeList {
  conversations: ConversationResponse[];
  messages: MessageResponse[];
  removedConversationIds: string[];
  nextCursor: string;
  hasMore: boolean;
}

/** What was found for one answer. */
interface Found {
  readonly conversationIds: string[];
  readonly messages: ChangedMessage[];
  readonly removedIds: string[];
}

/** Tells an app that was away what it missed in all conversations of its person. */
@Injectable()
export class ChangeService {
  // oxlint-disable-next-line max-params -- Nest gives each by itself
  constructor(
    private readonly changes: ChangeRepository,
    private readonly views: ConversationViews,
    private readonly people: ChatPeople,
    private readonly clock: ChangeClock,
    private readonly uow: UnitOfWork,
  ) {}

  /**
   * First the conversations, then the messages with the oldest change first, then what the person is no longer in. Everything is as it is now.
   *
   * @throws ValidationFailedError when it isn't a cursor.
   * @throws ChangesCursorExpiredError when it is older than 7 days.
   */
  async list(
    { id: userId, organizationId }: MemberCaller,
    cursor: string,
    limit: number,
  ): Promise<ChangeList> {
    const start = readChangeCursor(cursor);
    return this.uow.runFor(organizationId, async () => {
      const window = windowOf(start, await this.clock.now(), new Date());
      const { found, next } = await this.find(userId, window, limit);
      const messages = await this.show(organizationId, found.messages);
      return {
        conversations: await this.views.find(
          organizationId,
          userId,
          found.conversationIds,
        ),
        messages,
        removedConversationIds: found.removedIds,
        nextCursor: writeChangeCursor(cursorAfter(window, next, new Date())),
        // A list in several parts took its time: what changed since it began is asked for at once.
        hasMore: next !== undefined || window.isContinued,
      };
    });
  }

  /** Fills one answer part by part, until it is full. */
  private async find(
    userId: string,
    window: ChangeWindow,
    limit: number,
  ): Promise<{ found: Found; next: ChangePosition | undefined }> {
    const found: Found = { conversationIds: [], messages: [], removedIds: [] };
    let next: ChangePosition | undefined = window.position;
    let room = limit;
    while (next !== undefined && room > 0) {
      const { after }: ChangePosition = next;
      const query = { userId, window, after, limit: room + 1 };
      // oxlint-disable-next-line no-await-in-loop -- how much room is left depends on the part before
      const step = await this.fill(next, query, found);
      next = step.next;
      room -= step.count;
    }
    return { found, next };
  }

  /** One more was asked for than there is room: it only says that there are more. */
  private async fill(
    { part }: ChangePosition,
    query: ChangeQuery,
    found: Found,
  ): Promise<{ count: number; next: ChangePosition | undefined }> {
    const room = query.limit - 1;
    if (part === "MESSAGES") {
      const messages = await this.changes.messages(query);
      const taken = messages.slice(0, room);
      found.messages.push(...taken);
      const last = taken.at(-1);
      return {
        count: taken.length,
        next:
          messages.length > room && last !== undefined
            ? { part, after: { xid: last.xid, id: last.message.id } }
            : { part: "REMOVALS" },
      };
    }
    const isAboutConversations = part === "CONVERSATIONS";
    const ids = isAboutConversations
      ? await this.changes.conversations(query)
      : await this.changes.removals(query);
    const taken = ids.slice(0, room);
    const list = isAboutConversations
      ? found.conversationIds
      : found.removedIds;
    list.push(...taken);
    const last = taken.at(-1);
    if (ids.length > room && last !== undefined)
      return {
        count: taken.length,
        next: { part, after: { xid: 0n, id: last } },
      };
    return {
      count: taken.length,
      next: isAboutConversations ? { part: "MESSAGES" } : undefined,
    };
  }

  private async show(
    organizationId: string,
    messages: readonly ChangedMessage[],
  ): Promise<MessageResponse[]> {
    const people = await this.people.of(
      organizationId,
      messages.flatMap(({ message }) => peopleIn(message)),
    );
    return messages.map(({ message, joinedNumber }) =>
      toMessageResponse(message, joinedNumber, people),
    );
  }
}
