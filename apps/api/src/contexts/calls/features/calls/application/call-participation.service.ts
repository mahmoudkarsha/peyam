import { Injectable } from "@nestjs/common";
import type { MemberCaller } from "@/shared/authentication/caller.js";
import { CallPolicies } from "../../neighbours/index.js";
import {
  CallAlreadyJoinedError,
  CallNotFoundError,
  CallNotJoinedError,
  ScreenSharingDisabledError,
} from "../domain/call.errors.js";
import type { Call } from "../domain/call.js";
import { CallAccess } from "./call-access.js";
import { CallChanges, type CallOf } from "./call-changes.js";
import { CallReader } from "./call-reader.service.js";
import { type CallConnection, connectionTo } from "./call-views.js";
import { CallRepository } from "./ports/call.repository.js";

/** What people do in calls themselves. */
@Injectable()
export class CallParticipation {
  // oxlint-disable-next-line max-params -- Nest gives each by itself
  constructor(
    private readonly calls: CallRepository,
    private readonly changes: CallChanges,
    private readonly reader: CallReader,
    private readonly access: CallAccess,
    private readonly policies: CallPolicies,
  ) {}

  /**
   * Answers a call through the media server, or gets into one that goes on. From another device it moves the person there.
   *
   * @throws CallNotFoundError, CallIsDirectError, CallRemovedError, CallAlreadyJoinedError, CallFullError
   */
  async join(caller: MemberCaller, callId: string): Promise<CallConnection> {
    const { organizationId, id: userId, sessionId } = caller;
    await this.reader.see(caller, callId);
    const policy = await this.policies.of(organizationId);
    const call = await this.changes.change(
      { organizationId, callId },
      async (goingOn) => {
        const isIn = goingOn.isJoined(userId);
        const wasInCall = (await this.calls.inCall([userId])).size > 0;
        goingOn.join(
          { userId, sessionId, at: new Date() },
          policy.maxCallParticipants,
        );
        if (wasInCall && !isIn) throw new CallAlreadyJoinedError();
      },
      { sessionId },
    );
    return connectionTo(call, await this.access.of(call, userId, policy));
  }

  /** @throws CallNotFoundError, CallNotRingingError */
  async reject(caller: MemberCaller, callId: string): Promise<void> {
    await this.reader.see(caller, callId);
    await this.changes.change(placeOf(caller, callId), (call) => {
      call.reject(caller.id, new Date());
    });
  }

  /** @throws CallNotFoundError, CallNotJoinedError */
  async hangUp(caller: MemberCaller, callId: string): Promise<void> {
    await this.changes.change(placeOf(caller, callId), (call) => {
      refuseStranger(call, caller.id);
      call.hangUp(caller.id, new Date());
    });
  }

  /** @throws CallNotFoundError, CallNotJoinedError, ScreenSharingDisabledError */
  async shareScreen(
    caller: MemberCaller,
    callId: string,
    isShared: boolean,
  ): Promise<void> {
    await this.reader.see(caller, callId);
    const { screenSharingEnabled } = await this.policies.of(
      caller.organizationId,
    );
    await this.changes.change(placeOf(caller, callId), (call) => {
      if (!call.isJoined(caller.id)) throw new CallNotJoinedError();
      if (!isShared) call.stopSharing(caller.id);
      else if (screenSharingEnabled) call.shareScreen(caller.id);
      else throw new ScreenSharingDisabledError();
    });
  }
}

const placeOf = ({ organizationId }: MemberCaller, callId: string): CallOf => ({
  organizationId,
  callId,
});

/** Somebody can also hang up before it rings, and after they left the conversation. Who never had to do with it learns nothing. */
function refuseStranger({ state }: Call, userId: string): void {
  if (state.people.every((person) => person.userId !== userId))
    throw new CallNotFoundError();
}
