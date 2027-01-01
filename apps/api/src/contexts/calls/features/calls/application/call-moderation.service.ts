import { Injectable } from "@nestjs/common";
import {
  type AuditDetails,
  type AuditEntry,
  AuditLog,
} from "@/shared/audit/audit-log.js";
import type { MemberCaller } from "@/shared/authentication/caller.js";
import { type CallSource, MediaRooms } from "../../media-server/index.js";
import { CallMembers } from "../../neighbours/index.js";
import { CallParticipantNotFoundError } from "../domain/call.errors.js";
import type { Call, Moderator } from "../domain/call.js";
import { CallChanges } from "./call-changes.js";
import { CallReader } from "./call-reader.service.js";

/** What of whom is switched off. */
export interface MuteOrder {
  readonly userId: string;
  readonly source: CallSource;
}

/**
 * What some people may do to others in a call: who started it, an admin of the group, an owner or admin of the organization. What they did
 * is in the organization's audit log.
 */
@Injectable()
export class CallModeration {
  // oxlint-disable-next-line max-params -- Nest gives each by itself
  constructor(
    private readonly changes: CallChanges,
    private readonly reader: CallReader,
    private readonly rooms: MediaRooms,
    private readonly members: CallMembers,
    private readonly audit: AuditLog,
  ) {}

  /**
   * They can switch it on again themselves. What was off already isn't written down. Their shared screen is over for everybody, also when
   * their app never says so.
   *
   * @throws CallNotFoundError, CallIsDirectError, CallNotJoinedError, ForbiddenError, CallParticipantNotFoundError
   * @throws MediaServerUnavailableError
   */
  async mute(
    caller: MemberCaller,
    callId: string,
    { userId, source }: MuteOrder,
  ): Promise<void> {
    const moderator = await this.moderator(caller, callId);
    const { call } = await this.reader.see(caller, callId);
    call.refuseUnlessModerator(moderator);
    call.refuseUnlessIn(userId);
    const { organizationId } = caller;
    const of = { organizationId, callId };
    const outcome = await this.rooms.mute(of, userId, source);
    if (outcome === "NOT_THERE") throw new CallParticipantNotFoundError();
    const writeDown = async () => {
      if (outcome === "MUTED")
        await this.writeDown("call.participant-muted", call, {
          userId,
          source,
        });
    };
    const changed =
      source === "SCREEN"
        ? await this.changes.changeIfThere(of, async (now) => {
            now.stopSharing(userId);
            await writeDown();
          })
        : undefined;
    // Also when the call ended in the meantime: the media server did it.
    if (changed === undefined)
      await this.changes.inOrganization(organizationId, writeDown);
  }

  /** @throws CallParticipantIsSelfError, and the same as `mute`. */
  async remove(
    caller: MemberCaller,
    callId: string,
    userId: string,
  ): Promise<void> {
    const moderator = await this.moderator(caller, callId);
    const { organizationId } = caller;
    await this.changes.change({ organizationId, callId }, async (call) => {
      call.refuseUnlessModerator(moderator);
      call.remove(userId, caller.id, new Date());
      await this.writeDown("call.participant-removed", call, { userId });
    });
  }

  /** @throws CallNotFoundError, CallIsDirectError, CallNotJoinedError, ForbiddenError */
  async end(caller: MemberCaller, callId: string): Promise<void> {
    const moderator = await this.moderator(caller, callId);
    const { organizationId } = caller;
    await this.changes.change({ organizationId, callId }, async (call) => {
      call.refuseUnlessModerator(moderator);
      call.end("ENDED_BY_MODERATOR", new Date());
      await this.writeDown("call.ended", call);
    });
  }

  /** Inside a transaction. It names the conversation and not the call, which is deleted after a day. */
  private async writeDown(
    action: AuditEntry["action"],
    { state: { conversationId } }: Call,
    metadata?: AuditDetails,
  ): Promise<void> {
    await this.audit.record({
      action,
      target: { type: "conversation", id: conversationId },
      ...(metadata !== undefined && { metadata }),
    });
  }

  private async moderator(
    caller: MemberCaller,
    callId: string,
  ): Promise<Moderator> {
    const { conversation } = await this.reader.see(caller, callId);
    return {
      userId: caller.id,
      isAdministrator:
        conversation.adminIds.includes(caller.id) ||
        (await this.members.isAdministrator(caller)),
    };
  }
}
