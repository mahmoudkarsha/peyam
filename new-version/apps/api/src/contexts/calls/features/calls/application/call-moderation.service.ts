import { Injectable } from "@nestjs/common";
import type { MemberCaller } from "@/shared/authentication/caller.js";
import { type CallSource, MediaRooms } from "../../media-server/index.js";
import { CallMembers } from "../../neighbours/index.js";
import type { Moderator } from "../domain/call.js";
import { CallChanges } from "./call-changes.js";
import { CallReader } from "./call-reader.service.js";

/** What of whom is switched off. */
export interface MuteOrder {
  readonly userId: string;
  readonly source: CallSource;
}

/** What some people may do to others in a call: who started it, an admin of the group, an owner or admin of the organization. */
@Injectable()
export class CallModeration {
  constructor(
    private readonly changes: CallChanges,
    private readonly reader: CallReader,
    private readonly rooms: MediaRooms,
    private readonly members: CallMembers,
  ) {}

  /**
   * They can switch it on again themselves.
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
    await this.rooms.mute({ organizationId, callId }, userId, source);
  }

  /** @throws CallParticipantIsSelfError, and the same as `mute`. */
  async remove(
    caller: MemberCaller,
    callId: string,
    userId: string,
  ): Promise<void> {
    const moderator = await this.moderator(caller, callId);
    const { organizationId } = caller;
    await this.changes.change({ organizationId, callId }, (call) => {
      call.refuseUnlessModerator(moderator);
      call.remove(userId, caller.id, new Date());
    });
  }

  /** @throws CallNotFoundError, CallIsDirectError, CallNotJoinedError, ForbiddenError */
  async end(caller: MemberCaller, callId: string): Promise<void> {
    const moderator = await this.moderator(caller, callId);
    const { organizationId } = caller;
    await this.changes.change({ organizationId, callId }, (call) => {
      call.refuseUnlessModerator(moderator);
      call.end("ENDED_BY_MODERATOR", new Date());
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
