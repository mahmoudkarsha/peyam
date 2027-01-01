import { Injectable } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { ConversationNotFoundError } from "../domain/conversation.errors.js";
import {
  type ConversationResponse,
  peopleOf,
  toConversationResponse,
} from "./conversation-response.js";
import { ChatPeople } from "./ports/chat-people.js";
import {
  type ConversationPage,
  type ConversationRow,
  ConversationRows,
} from "./ports/conversation-rows.js";

/** Somebody's conversations, whole: with names, counts and the last message. Each call is two statements, for any number of them. */
@Injectable()
export class ConversationViews {
  constructor(
    private readonly rows: ConversationRows,
    private readonly people: ChatPeople,
    private readonly uow: UnitOfWork,
  ) {}

  /** @throws ConversationNotFoundError when the person isn't in it. */
  async one(
    organizationId: string,
    userId: string,
    conversationId: string,
  ): Promise<ConversationResponse> {
    const [found] = await this.find(organizationId, userId, [conversationId]);
    if (found === undefined) throw new ConversationNotFoundError();
    return found;
  }

  /** Those of these that the person is in. */
  async find(
    organizationId: string,
    userId: string,
    conversationIds: readonly string[],
  ): Promise<ConversationResponse[]> {
    return this.uow.runFor(organizationId, async () =>
      this.complete(
        organizationId,
        await this.rows.find(userId, conversationIds),
      ),
    );
  }

  async list(
    organizationId: string,
    userId: string,
    page: ConversationPage,
  ): Promise<ConversationResponse[]> {
    return this.uow.runFor(organizationId, async () =>
      this.complete(organizationId, await this.rows.list(userId, page)),
    );
  }

  /** One conversation as each of these members sees it. */
  async forMembers(
    organizationId: string,
    conversationId: string,
    userIds: readonly string[],
  ): Promise<{ userId: string; conversation: ConversationResponse }[]> {
    return this.uow.runFor(organizationId, async () => {
      const rows = await this.rows.forMembers(conversationId, userIds);
      const seen = await this.complete(organizationId, rows);
      return seen.map((conversation, at) => ({
        userId: rows[at]?.userId ?? "",
        conversation,
      }));
    });
  }

  private async complete(
    organizationId: string,
    rows: readonly ConversationRow[],
  ): Promise<ConversationResponse[]> {
    const people = await this.people.of(organizationId, rows.flatMap(peopleOf));
    return rows.map((row) => toConversationResponse(row, people));
  }
}
