import { Injectable } from "@nestjs/common";
import { type AuditActor, AuditLog } from "@/shared/audit/audit-log.js";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { EventPublisher } from "@/shared/events/event-publisher.js";
import { Outbox } from "@/shared/messaging/outbox.js";
import type { AfterCommit } from "../../../shared/chat-live.js";
import {
  ConversationDeleted,
  ConversationLeft,
} from "../../../shared/integration-events.js";
import { ReadyFiles } from "../../../shared/ready-files.js";
import type { Membership } from "../domain/conversation.js";
import { ConversationNews } from "./conversation-news.js";
import { ConversationRepository } from "./ports/conversation.repository.js";

/** The job that removes the messages of a deleted conversation. Its subject is the conversation. */
export const REMOVE_CONVERSATION = "remove-conversation";

const MESSAGES_AT_ONCE = 500;

/** How somebody gets out of a group, and how a group ends. */
@Injectable()
export class ConversationEnding {
  // oxlint-disable-next-line max-params -- Nest gives each by itself
  constructor(
    private readonly conversations: ConversationRepository,
    private readonly news: ConversationNews,
    private readonly files: ReadyFiles,
    private readonly audit: AuditLog,
    private readonly events: EventPublisher,
    private readonly outbox: Outbox,
    private readonly uow: UnitOfWork,
  ) {}

  /**
   * Takes somebody out. The oldest member becomes admin when nobody else is one, and with the last member the group goes. Inside a transaction
   * that holds the conversation.
   *
   * @param actor - For a job. A request says itself who did it.
   */
  async takeOut(
    organizationId: string,
    membership: Membership,
    actor?: AuditActor,
  ): Promise<AfterCommit> {
    const { conversationId, userId, memberCount } = membership;
    if (memberCount === 1)
      return this.delete(organizationId, membership, actor);
    await this.conversations.takeOut(conversationId, userId);
    await this.conversations.appointAdmin(conversationId);
    await this.events.publishReliably([
      new ConversationLeft(organizationId, conversationId, userId),
    ]);
    const tellOthers = await this.news.changed(
      organizationId,
      conversationId,
      memberCount - 1,
    );
    return async () => {
      await this.news.removed(organizationId, conversationId, [userId]);
      await tellOthers();
    };
  }

  /** At once for everybody in it. A job removes its messages afterwards: there can be very many. */
  async delete(
    organizationId: string,
    { conversationId, type, pictureFileId }: Membership,
    actor?: AuditActor,
  ): Promise<AfterCommit> {
    const userIds = await this.conversations.close(conversationId);
    if (pictureFileId !== undefined)
      await this.files.release(organizationId, [pictureFileId]);
    await this.outbox.add({
      kind: "job",
      name: REMOVE_CONVERSATION,
      subject: conversationId,
      data: {},
    });
    await this.audit.record({
      action: "conversation.deleted",
      target: { type: "conversation", id: conversationId },
      metadata: { type },
      ...(actor !== undefined && { actor }),
    });
    await this.events.publishReliably([
      new ConversationDeleted(organizationId, conversationId),
    ]);
    return async () =>
      this.news.closed(organizationId, conversationId, userIds);
  }

  /** What the job {@link REMOVE_CONVERSATION} does, in small steps. Does nothing to a conversation that isn't deleted. */
  async removeContents(
    organizationId: string,
    conversationId: string,
  ): Promise<void> {
    let isEmpty: boolean;
    do {
      // oxlint-disable-next-line no-await-in-loop -- one step after the other
      isEmpty = await this.uow.runFor(organizationId, async () => {
        const fileIds = await this.conversations.removeMessages(
          conversationId,
          MESSAGES_AT_ONCE,
        );
        if (fileIds !== undefined && fileIds.length > 0)
          await this.files.release(
            organizationId,
            await this.conversations.withoutUsed(fileIds),
          );
        if (fileIds === undefined)
          await this.conversations.remove(conversationId);
        return fileIds === undefined;
      });
    } while (!isEmpty);
  }
}
