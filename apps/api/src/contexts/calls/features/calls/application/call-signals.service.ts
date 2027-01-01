import { Injectable } from "@nestjs/common";
import type { MemberCaller } from "@/shared/authentication/caller.js";
import {
  CallClients,
  type ClientConnection,
  CallConversations,
  CallPolicies,
} from "../../neighbours/index.js";
import {
  CallAlreadyJoinedError,
  CallBusyError,
  CallNeedsMediaServerError,
  CallNotFoundError,
} from "../domain/call.errors.js";
import type { Call } from "../domain/call.js";
import { CallChanges } from "./call-changes.js";
import { CallMemory, type IceCandidate } from "./ports/call-memory.js";
import { CallRepository } from "./ports/call.repository.js";

/** Who sends a signal, and over which connection. */
export interface SignalSource {
  readonly caller: MemberCaller;
  readonly connectionId: string;
}

/**
 * Carries offer, answer and candidates between the two connections of a direct call. They have the addresses of people in them: they are
 * never in the database or in a log.
 */
@Injectable()
export class CallSignals {
  // oxlint-disable-next-line max-params -- Nest gives each by itself
  constructor(
    private readonly calls: CallRepository,
    private readonly changes: CallChanges,
    private readonly memory: CallMemory,
    private readonly clients: CallClients,
    private readonly conversations: CallConversations,
    private readonly policies: CallPolicies,
  ) {}

  /**
   * Makes the call ring. This connection is the caller from now on.
   *
   * @throws CallNotFoundError, CallNeedsMediaServerError, CallBusyError
   */
  async offer(
    { caller, connectionId }: SignalSource,
    callId: string,
    offer: string,
  ): Promise<void> {
    const { organizationId, id: userId } = caller;
    const { state } = await this.mine(caller, callId);
    const [{ recordingEnabled }, conversation] = await Promise.all([
      this.policies.of(organizationId),
      this.conversations.find(organizationId, state.conversationId, userId),
    ]);
    const called = conversation?.memberIds.find((id) => id !== userId);
    if (called === undefined) throw new CallNotFoundError();
    await this.changes.change({ organizationId, callId }, async (call) => {
      const { route, status } = call.state;
      // Before anybody asks who is busy: in a call through the media server the others are, with this very call.
      if (
        route === "MEDIA_SERVER" ||
        (status === "PREPARED" && recordingEnabled)
      )
        throw new CallNeedsMediaServerError();
      await this.calls.hold(state.conversationId, [userId, called]);
      if ((await this.calls.busy([called])).size > 0) throw new CallBusyError();
      call.offer(userId, connectionId, called);
      // Before it is saved: as soon as it rings, somebody can ask for it.
      await this.memory.keepOffer(callId, offer);
    });
  }

  /**
   * Takes the call. The first device that does has it.
   *
   * @throws CallNotFoundError, CallNotRingingError, CallAlreadyJoinedError
   */
  async answer(
    { caller, connectionId }: SignalSource,
    callId: string,
    answer: string,
  ): Promise<void> {
    const { organizationId, id: userId, sessionId } = caller;
    await this.mine(caller, callId);
    const call = await this.changes.change(
      { organizationId, callId },
      async (ringing) => {
        if (
          (await this.calls.inCall([userId])).size > 0 &&
          !ringing.isJoined(userId)
        )
          throw new CallAlreadyJoinedError();
        ringing.answer({ userId, sessionId, at: new Date() }, connectionId);
      },
      { connectionId },
    );
    const other = call.otherSide(userId, connectionId);
    if (other !== undefined)
      await this.clients.toConnection(organizationId, other, {
        type: "CALL_ANSWERED",
        body: { callId, answer },
      });
    await this.deliverKept(call, { userId, connectionId });
  }

  /**
   * Passes on a way to reach this side. Those of the caller wait until somebody answers.
   *
   * @throws CallNotFoundError, CallNotJoinedError
   */
  async candidate(
    { caller, connectionId }: SignalSource,
    callId: string,
    candidate: IceCandidate,
  ): Promise<void> {
    const other = (await this.mine(caller, callId)).otherSide(
      caller.id,
      connectionId,
    );
    if (other !== undefined) {
      await this.send(caller.organizationId, callId, other, candidate);
      return;
    }
    await this.memory.keepCandidate(callId, candidate);
    // Somebody may have answered since we looked, and taken what was kept before this one came.
    const now = await this.mine(caller, callId);
    const callee = now.otherSide(caller.id, connectionId);
    if (callee !== undefined) await this.deliverKept(now, callee);
  }

  private async deliverKept(
    { state }: Call,
    to: ClientConnection,
  ): Promise<void> {
    for (const candidate of await this.memory.takeCandidates(state.id))
      // oxlint-disable-next-line no-await-in-loop -- in the order in which they came
      await this.send(state.organizationId, state.id, to, candidate);
  }

  private async send(
    organizationId: string,
    callId: string,
    to: ClientConnection,
    candidate: IceCandidate,
  ): Promise<void> {
    await this.clients.toConnection(organizationId, to, {
      type: "ICE_CANDIDATE_ADDED",
      body: { callId, candidate },
    });
  }

  /** A call that the person started, or that rings or rang for them. Nobody else learns that there is one. */
  private async mine(
    { organizationId, id: userId }: MemberCaller,
    callId: string,
  ): Promise<Call> {
    const call = await this.changes.inOrganization(organizationId, async () =>
      this.calls.find(callId),
    );
    if (
      call === undefined ||
      call.isOver ||
      call.state.people.every((person) => person.userId !== userId)
    )
      throw new CallNotFoundError();
    return call;
  }
}
