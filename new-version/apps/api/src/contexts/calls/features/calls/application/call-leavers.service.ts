import { Injectable } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { CallMembers } from "../../neighbours/index.js";
import type { Call } from "../domain/call.js";
import { CallChanges } from "./call-changes.js";
import { CallRepository } from "./ports/call.repository.js";

/** Takes people out of calls who may no longer be there, and ends calls that nobody may hold any more. */
@Injectable()
export class CallLeavers {
  constructor(
    private readonly calls: CallRepository,
    private readonly changes: CallChanges,
    private readonly members: CallMembers,
    private readonly uow: UnitOfWork,
  ) {}

  /** They are no member any more. */
  async left(organizationId: string, userId: string): Promise<void> {
    await this.forCallsOf(organizationId, userId, (call) => {
      call.leave(userId, new Date());
    });
  }

  /**
   * Their logins ended: in every organization.
   *
   * @param keptSessionId - The one that goes on. A call that is held with it does too.
   */
  async signedOut(
    userIds: readonly string[],
    keptSessionId?: string,
  ): Promise<void> {
    for (const userId of userIds)
      // oxlint-disable-next-line no-await-in-loop -- at most 500, and few of them are in a call
      await this.signedOutOne(userId, keptSessionId);
  }

  /** The organization was suspended or deleted. */
  async organizationStopped(organizationId: string): Promise<void> {
    const ids = await this.changes.inOrganization(organizationId, async () =>
      this.calls.unfinished(),
    );
    for (const callId of ids)
      // oxlint-disable-next-line no-await-in-loop -- one after the other is fast enough
      await this.changes.changeIfThere({ organizationId, callId }, (call) => {
        call.end("ENDED_BY_MODERATOR", new Date());
      });
  }

  /** They are out of a group. */
  async leftConversation(
    organizationId: string,
    conversationId: string,
    userId: string,
  ): Promise<void> {
    await this.forCallOfConversation(organizationId, conversationId, (call) => {
      call.leave(userId, new Date());
    });
  }

  /** A group is gone. */
  async conversationDeleted(
    organizationId: string,
    conversationId: string,
  ): Promise<void> {
    await this.forCallOfConversation(organizationId, conversationId, (call) => {
      call.end("ENDED_BY_MODERATOR", new Date());
    });
  }

  /**
   * A live connection ended. Most often an app was closed, and a call through the media server goes on without it. But it is also the first
   * sign that somebody signed out.
   */
  async connectionEnded(
    organizationId: string,
    userId: string,
    connectionId: string,
  ): Promise<void> {
    await this.connectionLost(organizationId, connectionId);
    await this.forCallsOf(organizationId, userId, async (call) => {
      const logins = call.joined.filter((one) => one.userId === userId);
      const gone = await this.members.goneAmong(organizationId, logins);
      if (gone.length > 0) call.leave(userId, new Date());
    });
  }

  /** One of the two connections of a direct call. */
  async connectionLost(
    organizationId: string,
    connectionId: string,
  ): Promise<void> {
    const callId = await this.changes.inOrganization(organizationId, async () =>
      this.calls.carriedBy(connectionId),
    );
    if (callId !== undefined)
      await this.changes.changeIfThere({ organizationId, callId }, (call) => {
        call.connectionLost(connectionId, new Date());
      });
  }

  private async signedOutOne(
    userId: string,
    keptSessionId: string | undefined,
  ): Promise<void> {
    const organizationIds = await this.uow.outside(async () =>
      this.members.organizationsOf(userId),
    );
    for (const organizationId of organizationIds)
      // oxlint-disable-next-line no-await-in-loop -- few people are in more than one
      await this.forCallsOf(organizationId, userId, (call) => {
        const person = call.joined.find((one) => one.userId === userId);
        // It may ring on for the login that is left.
        if (person?.sessionId === keptSessionId && person !== undefined) return;
        if (person === undefined && keptSessionId !== undefined) return;
        call.leave(userId, new Date());
      });
  }

  private async forCallsOf(
    organizationId: string,
    userId: string,
    work: (call: Call) => void | Promise<void>,
  ): Promise<void> {
    const ids = await this.changes.inOrganization(organizationId, async () =>
      this.calls.unfinished(userId),
    );
    for (const callId of ids)
      // oxlint-disable-next-line no-await-in-loop -- they are in one, and a few may ring
      await this.changes.changeIfThere({ organizationId, callId }, work);
  }

  private async forCallOfConversation(
    organizationId: string,
    conversationId: string,
    work: (call: Call) => void,
  ): Promise<void> {
    const callId = await this.changes.inOrganization(organizationId, async () =>
      this.calls.ofConversation(conversationId),
    );
    if (callId !== undefined)
      await this.changes.changeIfThere({ organizationId, callId }, work);
  }
}
