import { Injectable } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { Outbox } from "@/shared/messaging/outbox.js";
import type { AfterCommit } from "../../../shared/chat-live.js";
import { ConversationEnding } from "./conversation-ending.js";
import { ConversationRepository } from "./ports/conversation.repository.js";

/** The job that takes somebody out of all groups of an organization that they left. Its subject is the person. */
export const LEAVE_GROUPS = "leave-groups";

/** What the job knows. */
export interface LeaveGroupsJob {
  readonly leftAt: string;
}

/** Ends what only counts for members of the organization. Direct conversations stay, and so do messages. */
@Injectable()
export class LeavingOrganization {
  constructor(
    private readonly conversations: ConversationRepository,
    private readonly ending: ConversationEnding,
    private readonly outbox: Outbox,
    private readonly uow: UnitOfWork,
  ) {}

  /** In a job: somebody can be in very many groups. */
  async leaveLater(
    organizationId: string,
    userId: string,
    leftAt: string,
  ): Promise<void> {
    const data: LeaveGroupsJob = { leftAt };
    await this.uow.runFor(organizationId, async () =>
      this.outbox.add({
        kind: "job",
        name: LEAVE_GROUPS,
        subject: userId,
        data,
      }),
    );
  }

  /**
   * One group after the other, each in a transaction of its own. Done again, it goes on where it stopped.
   *
   * @param leftAt - Whoever came back meanwhile keeps the groups that they joined since.
   */
  async leaveAll(
    organizationId: string,
    userId: string,
    leftAt: Date,
  ): Promise<void> {
    let tell: AfterCommit | undefined;
    do {
      // oxlint-disable-next-line no-await-in-loop -- one after the other
      tell = await this.leaveNext(organizationId, userId, leftAt);
      // oxlint-disable-next-line no-await-in-loop
      await tell?.();
    } while (tell !== undefined);
  }

  /** @returns Undefined when there is no group left. */
  private async leaveNext(
    organizationId: string,
    userId: string,
    leftAt: Date,
  ): Promise<AfterCommit | undefined> {
    return this.uow.runFor(organizationId, async () => {
      const [id] = await this.conversations.groupsJoinedBefore(
        userId,
        leftAt,
        1,
      );
      if (id === undefined) return undefined;
      await this.conversations.hold(id);
      const membership = await this.conversations.membership(id, userId);
      // Somebody else removed them while this waited.
      if (membership === undefined) return async () => Promise.resolve();
      return this.ending.takeOut(organizationId, membership, {
        type: "SYSTEM",
        id: LEAVE_GROUPS,
      });
    });
  }
}
