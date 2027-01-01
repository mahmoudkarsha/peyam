import { randomUUIDv7 } from "node:crypto";
import { Injectable } from "@nestjs/common";
import type { MemberCaller } from "@/shared/authentication/caller.js";
import { EventPublisher } from "@/shared/events/event-publisher.js";
import { LargeCallStarted } from "../../../shared/integration-events.js";
import {
  MediaRooms,
  MediaServerUnavailableError,
} from "../../media-server/index.js";
import {
  type CallConversation,
  CallConversations,
  CallPolicies,
  type CallPolicy,
} from "../../neighbours/index.js";
import { CallRecorder } from "../../recordings/index.js";
import {
  CallAlreadyJoinedError,
  CallBusyError,
  CallInProgressError,
  CallNotFoundError,
  CallNotSupportedError,
  ConversationNotFoundError,
} from "../domain/call.errors.js";
import { Call } from "../domain/call.js";
import {
  OFFER_MS,
  PREPARATION_MS,
  refuseConversation,
  refuseDisabled,
  ringsIn,
  routeOf,
} from "../domain/call-rules.js";
import { CallAccess } from "./call-access.js";
import { CallAftermath } from "./call-aftermath.js";
import { CallChanges } from "./call-changes.js";
import { CallJob } from "./call-jobs.js";
import { type CallConnection, connectionTo } from "./call-views.js";
import { CallMemory } from "./ports/call-memory.js";
import { CallRepository } from "./ports/call.repository.js";

/** What somebody wants to start, and where. */
export interface NewCall {
  readonly conversationId: string;
  readonly video: boolean;
}

/** Starts calls. */
@Injectable()
export class CallStarter {
  // oxlint-disable-next-line max-params -- Nest gives each by itself
  constructor(
    private readonly calls: CallRepository,
    private readonly changes: CallChanges,
    private readonly aftermath: CallAftermath,
    private readonly access: CallAccess,
    private readonly conversations: CallConversations,
    private readonly policies: CallPolicies,
    private readonly rooms: MediaRooms,
    private readonly recorder: CallRecorder,
    private readonly memory: CallMemory,
    private readonly events: EventPublisher,
  ) {}

  /**
   * Through the media server it rings at once. A direct call waits for its offer. The order of the checks is part of the contract.
   *
   * @throws CallsDisabledError, VideoDisabledError, CallNotSupportedError, GroupCallsDisabledError
   * @throws ConversationNotFoundError
   * @throws MediaServerUnavailableError, RecordingUnavailableError, RecordingSpaceFullError
   * @throws CallInProgressError, CallAlreadyJoinedError, CallBusyError
   */
  async start(caller: MemberCaller, wanted: NewCall): Promise<CallConnection> {
    const { organizationId, id: userId } = caller;
    const policy = await this.policies.of(organizationId);
    refuseDisabled(policy, wanted.video);
    const conversation = await this.conversations.find(
      organizationId,
      wanted.conversationId,
      userId,
    );
    if (conversation === undefined) throw new ConversationNotFoundError();
    refuseConversation(policy, conversation.type);
    const recorded = policy.recordingEnabled;
    const route = routeOf(conversation.type, recorded);
    if (route === "MEDIA_SERVER" && !this.rooms.isThere)
      throw new MediaServerUnavailableError();
    if (recorded) await this.recorder.refuseWithoutSpace();
    const call = Call.prepare(
      {
        id: randomUUIDv7(),
        organizationId,
        conversationId: conversation.id,
        conversationType: conversation.type,
        route,
        video: wanted.video,
        recorded,
        startedBy: userId,
        startedAt: new Date(),
      },
      caller.sessionId,
    );
    await this.reserve(call, conversation);
    return route === "DIRECT"
      ? connectionTo(call)
      : this.open(call, conversation, policy);
  }

  /** From here on nobody else starts one there, or with them. */
  private async reserve(
    call: Call,
    { type, name, memberIds }: CallConversation,
  ): Promise<void> {
    const { state } = call;
    const { id, organizationId, conversationId, startedBy } = state;
    const others = memberIds.filter((member) => member !== startedBy);
    const called = type === "DIRECT" ? others : [];
    // Somebody who is alone in a conversation has nobody to call.
    if (others.length === 0) throw new CallNotSupportedError();
    await this.changes.inOrganization(organizationId, async () => {
      await this.calls.hold(conversationId, [startedBy, ...called]);
      const running = await this.calls.ofConversation(conversationId);
      if (running !== undefined) throw new CallInProgressError(running);
      if ((await this.calls.inCall([startedBy])).size > 0)
        throw new CallAlreadyJoinedError();
      if ((await this.calls.busy(called)).size > 0) throw new CallBusyError();
      await this.calls.add(call);
      if (state.recorded)
        await this.recorder.prepare({
          organizationId,
          callId: id,
          conversationId,
          conversationType: state.conversationType,
          conversationName: type === "GROUP" ? name : undefined,
          video: state.video,
          startedBy,
          participantIds: [startedBy],
          startedAt: state.startedAt,
        });
      await this.aftermath.plan(id, CallJob.DROP, {
        inMs: state.route === "DIRECT" ? OFFER_MS : PREPARATION_MS,
      });
    });
  }

  /** The room and the recorder first: nobody is called into a call that can't be held, or wouldn't be recorded. */
  private async open(
    call: Call,
    conversation: CallConversation,
    policy: CallPolicy,
  ): Promise<CallConnection> {
    const { id: callId, organizationId, recorded, startedBy } = call.state;
    const place = { organizationId, callId };
    try {
      await this.memory.rememberOwner(callId, organizationId);
      // The recorder takes a place too.
      await this.rooms.create(
        place,
        policy.maxCallParticipants + (recorded ? 1 : 0),
      );
      if (recorded) await this.recorder.start(place);
      const ringing = await this.ring(place, conversation);
      return connectionTo(
        ringing,
        await this.access.of(ringing, startedBy, policy),
      );
    } catch (error) {
      await this.changes.changeIfThere(place, (prepared) => {
        prepared.end("FAILED", new Date());
      });
      // At once, and not only by the job after the end: an owner never sees a recording of a call that wasn't held.
      if (recorded) await this.recorder.discard(place);
      // It took so long that a job dropped it.
      throw error instanceof CallNotFoundError
        ? new MediaServerUnavailableError({ cause: error })
        : error;
    }
  }

  private async ring(
    place: { organizationId: string; callId: string },
    { id, type, memberIds }: CallConversation,
  ): Promise<Call> {
    return this.changes.change(place, async (call) => {
      const { startedBy, startedAt } = call.state;
      const others = memberIds.filter((member) => member !== startedBy);
      const rings = type === "DIRECT" || ringsIn("GROUP", memberIds.length);
      const inCall = await this.calls.inCall(others);
      call.ring(rings ? others.filter((member) => !inCall.has(member)) : []);
      if (!rings)
        await this.events.publishReliably([
          new LargeCallStarted(
            place.organizationId,
            {
              callId: place.callId,
              conversationId: id,
              callerUserId: startedBy,
            },
            others,
            startedAt.toISOString(),
          ),
        ]);
    });
  }
}
