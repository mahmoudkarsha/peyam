import { Injectable } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { ConversationNotFoundError } from "../domain/conversation.errors.js";
import type { Membership } from "../domain/conversation.js";
import {
  type ConversationMember,
  type ConversationPlace,
  ConversationRepository,
  type MemberRange,
  type Receipt,
} from "./ports/conversation.repository.js";

/** Who is in a conversation, and its numbers: for the features that write into it. Every call but `idsOf` joins their transaction. */
@Injectable()
export class ConversationAccess {
  constructor(
    private readonly conversations: ConversationRepository,
    private readonly uow: UnitOfWork,
  ) {}

  /** @throws ConversationNotFoundError for everybody who isn't in it. */
  async find(conversationId: string, userId: string): Promise<Membership> {
    const own = await this.conversations.membership(conversationId, userId);
    if (own === undefined) throw new ConversationNotFoundError();
    return own;
  }

  /**
   * The same, and nobody else changes the conversation until the transaction ends. One after the other, so numbers have no gaps.
   *
   * @throws ConversationNotFoundError
   */
  async hold(conversationId: string, userId: string): Promise<Membership> {
    await this.conversations.hold(conversationId);
    // After waiting: what was true before may have changed meanwhile.
    return this.find(conversationId, userId);
  }

  /** For what the server writes itself. Undefined when the conversation is gone. */
  async holdWithoutMember(
    conversationId: string,
  ): Promise<ConversationPlace | undefined> {
    await this.conversations.hold(conversationId);
    return this.placeOf(conversationId);
  }

  /** Undefined when the conversation is gone. */
  async placeOf(
    conversationId: string,
  ): Promise<ConversationPlace | undefined> {
    return this.conversations.place(conversationId);
  }

  async member(
    conversationId: string,
    userId: string,
  ): Promise<ConversationMember | undefined> {
    return this.conversations.member(conversationId, userId);
  }

  /** All, or a part in the order of their IDs. */
  async members(
    conversationId: string,
    range?: MemberRange,
  ): Promise<ConversationMember[]> {
    return this.conversations.members(conversationId, range);
  }

  async membersOfAll(
    conversationIds: readonly string[],
  ): Promise<ReadonlyMap<string, ConversationMember[]>> {
    return this.conversations.membersOfAll(conversationIds);
  }

  /** The number of a new message. */
  async takeNumber(conversationId: string, at: Date): Promise<number> {
    return this.conversations.takeNumber(conversationId, at);
  }

  /** A message of it was changed. */
  async touch(conversationId: string): Promise<void> {
    await this.conversations.touch(conversationId);
  }

  /** Undefined when they were that far already. */
  async raise(
    conversationId: string,
    userId: string,
    receipt: Receipt,
  ): Promise<Receipt | undefined> {
    return this.conversations.raise(conversationId, userId, receipt);
  }

  /** A message that somebody didn't write with their own hands: it marks only itself as read, and nothing that they haven't seen. */
  async raiseWhoIsUpToDate(
    conversationId: string,
    userId: string,
  ): Promise<void> {
    await this.conversations.raiseWhoIsUpToDate(conversationId, userId);
  }

  /** All conversations of somebody, for a new live connection. */
  async idsOf(organizationId: string, userId: string): Promise<string[]> {
    return this.uow.runFor(organizationId, async () =>
      this.conversations.idsOf(userId),
    );
  }
}
