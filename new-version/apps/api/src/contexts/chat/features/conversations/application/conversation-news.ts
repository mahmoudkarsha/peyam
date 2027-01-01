import { Injectable, Logger } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { Outbox } from "@/shared/messaging/outbox.js";
import { type AfterCommit, ChatLive } from "../../../shared/chat-live.js";
import { inParts, PEOPLE_AT_ONCE } from "../../../shared/many-members.js";
import { hasManyMembers } from "../domain/conversation.js";
import { ConversationViews } from "./conversation-views.js";
import { ConversationRepository } from "./ports/conversation.repository.js";

/** The job that tells the many members of a conversation that it changed. Its subject is the conversation. */
export const TELL_MEMBERS = "tell-conversation-members";

/** What the job knows. */
export interface TellMembersJob {
  /** Who is new in it. */
  readonly entered: readonly string[];
}

/** Tells people what happened to their conversations. What changed is saved before, so nothing here makes a request fail. */
@Injectable()
export class ConversationNews {
  private readonly logger = new Logger(ConversationNews.name);

  // oxlint-disable-next-line max-params -- Nest gives each by itself
  constructor(
    private readonly conversations: ConversationRepository,
    private readonly views: ConversationViews,
    private readonly live: ChatLive,
    private readonly outbox: Outbox,
    private readonly uow: UnitOfWork,
  ) {}

  /**
   * Inside the transaction of the change. What it returns is called after it, and tells everybody in the conversation. When there are many, a
   * job does it.
   *
   * @param entered - Who is new in it: from then on, they hear what is sent to the conversation.
   */
  async changed(
    organizationId: string,
    conversationId: string,
    memberCount: number,
    entered: readonly string[] = [],
  ): Promise<AfterCommit> {
    if (!hasManyMembers(memberCount))
      return async () => this.tell(organizationId, conversationId, entered);
    const data: TellMembersJob = { entered };
    await this.outbox.add({
      kind: "job",
      name: TELL_MEMBERS,
      subject: conversationId,
      data,
    });
    return async () => Promise.resolve();
  }

  /** After the transaction: these people are no longer in it. They hear nothing of it from then on. */
  async removed(
    organizationId: string,
    conversationId: string,
    userIds: readonly string[],
  ): Promise<void> {
    await this.live.leave(organizationId, conversationId, userIds);
    await this.tellGone(organizationId, conversationId, userIds);
  }

  /** After the transaction: it is gone for all of them. */
  async closed(
    organizationId: string,
    conversationId: string,
    userIds: readonly string[],
  ): Promise<void> {
    await this.live.close(organizationId, conversationId);
    await this.tellGone(organizationId, conversationId, userIds);
  }

  /** Each gets it with their own numbers. */
  async tell(
    organizationId: string,
    conversationId: string,
    entered: readonly string[],
  ): Promise<void> {
    try {
      if (entered.length > 0)
        await this.live.enter(organizationId, conversationId, entered);
      await this.tellAll(organizationId, conversationId);
    } catch (error) {
      this.logger.warn(
        { err: error, conversationId },
        "not everybody heard that a conversation changed",
      );
    }
  }

  private async tellGone(
    organizationId: string,
    conversationId: string,
    userIds: readonly string[],
  ): Promise<void> {
    for (const part of inParts(userIds))
      // oxlint-disable-next-line no-await-in-loop -- one part after the other
      await this.live.toPeople(organizationId, part, {
        type: "CONVERSATION_REMOVED",
        body: { conversationId },
      });
  }

  private async tellAll(
    organizationId: string,
    conversationId: string,
  ): Promise<void> {
    let after: string | undefined;
    let count: number;
    do {
      // oxlint-disable-next-line no-await-in-loop -- one part after the other
      const userIds = await this.nextMembers(
        organizationId,
        conversationId,
        after,
      );
      // oxlint-disable-next-line no-await-in-loop
      await this.tellPart(organizationId, conversationId, userIds);
      count = userIds.length;
      after = userIds.at(-1);
    } while (count === PEOPLE_AT_ONCE);
  }

  private async nextMembers(
    organizationId: string,
    conversationId: string,
    after: string | undefined,
  ): Promise<string[]> {
    const members = await this.uow.runFor(organizationId, async () =>
      this.conversations.members(conversationId, {
        after,
        limit: PEOPLE_AT_ONCE,
      }),
    );
    return members.map(({ userId }) => userId);
  }

  private async tellPart(
    organizationId: string,
    conversationId: string,
    userIds: readonly string[],
  ): Promise<void> {
    const seen = await this.views.forMembers(
      organizationId,
      conversationId,
      userIds,
    );
    await Promise.all(
      seen.map(async ({ userId, conversation }) =>
        this.live.toPeople(organizationId, [userId], {
          type: "CONVERSATION_CHANGED",
          body: { conversation },
        }),
      ),
    );
  }
}
