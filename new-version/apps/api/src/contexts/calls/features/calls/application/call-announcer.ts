import { Injectable } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import {
  CallClients,
  type CallConversation,
  CallConversations,
  type Device,
} from "../../neighbours/index.js";
import type { Call } from "../domain/call.js";
import type { CallChange } from "../domain/call.changes.js";
import { CallAftermath } from "./call-aftermath.js";
import { CallJob } from "./call-jobs.js";
import { CallViews } from "./call-views.js";
import { CallMemory } from "./ports/call-memory.js";

const AGAIN_MS = 1000;

type ChangeOf<Kind extends CallChange["kind"]> = Extract<
  CallChange,
  { kind: Kind }
>;

/** Tells connected clients what happened to a call, after it is saved. Nothing here can fail a change. */
@Injectable()
export class CallAnnouncer {
  // oxlint-disable-next-line max-params -- Nest gives each by itself
  constructor(
    private readonly clients: CallClients,
    private readonly conversations: CallConversations,
    private readonly views: CallViews,
    private readonly memory: CallMemory,
    private readonly aftermath: CallAftermath,
    private readonly uow: UnitOfWork,
  ) {}

  /** @param device - Who did it, and knows it already. */
  async tell(
    call: Call,
    changes: readonly CallChange[],
    device?: Device,
  ): Promise<void> {
    if (changes.length === 0) return;
    const { organizationId, conversationId } = call.state;
    const conversation = await this.conversations.get(
      organizationId,
      conversationId,
    );
    for (const change of changes)
      // oxlint-disable-next-line no-await-in-loop -- clients hear them in the order in which they happened
      await this.tellOne(call, change, { conversation, device });
  }

  /** At most once a second for each call. What comes in between is told by a job. */
  async tellPeople(call: Call): Promise<void> {
    const { id, organizationId, conversationId, route } = call.state;
    // In a direct call the answer and the end say it already.
    if (call.isOver || route === "DIRECT") return;
    if (await this.memory.mayTellPeople(id)) {
      await this.clients.toConversation(organizationId, conversationId, {
        type: "CALL_PARTICIPANTS_CHANGED",
        body: {
          callId: id,
          conversationId,
          participants: await this.views.participants(call),
        },
      });
    } else if (await this.memory.mayPlanTelling(id))
      await this.uow.runFor(organizationId, async () =>
        this.aftermath.plan(id, CallJob.TELL_PEOPLE, { inMs: AGAIN_MS }),
      );
  }

  private async tellOne(
    call: Call,
    change: CallChange,
    { conversation, device }: Audience,
  ): Promise<void> {
    switch (change.kind) {
      case "RANG":
        return this.rang(call, change, conversation);
      case "STOPPED_RINGING":
        return this.over(
          call,
          change.userIds,
          change.reason,
          change.reason === "ANSWERED_ELSEWHERE" ? device : undefined,
        );
      case "PEOPLE":
        return this.tellPeople(call);
      case "OUT":
        if (change.isRemoved) await this.over(call, [change.userId], "REMOVED");
        return undefined;
      case "SCREEN":
        return this.screen(call, change);
      case "SCREEN_TAKEN":
        return undefined;
      case "ENDED":
        return this.ended(call, change, conversation);
    }
  }

  private async rang(
    call: Call,
    { userIds }: ChangeOf<"RANG">,
    conversation: CallConversation | undefined,
  ): Promise<void> {
    if (conversation === undefined) return;
    const { organizationId, conversationId } = call.state;
    if (conversation.type === "GROUP")
      await this.clients.toConversation(organizationId, conversationId, {
        type: "CALL_STARTED",
        body: { call: await this.views.view(call, conversation) },
      });
    const [first] = userIds;
    if (first !== undefined)
      // It looks the same for everybody for whom it rings.
      await this.clients.toPeople(organizationId, userIds, {
        type: "CALL_RINGING",
        body: { call: await this.views.view(call, conversation, first) },
      });
  }

  private async over(
    { state }: Call,
    userIds: readonly string[],
    reason: string,
    except?: Device,
  ): Promise<void> {
    await this.clients.toPeople(
      state.organizationId,
      userIds,
      {
        type: "CALL_ENDED",
        body: {
          callId: state.id,
          conversationId: state.conversationId,
          reason,
        },
      },
      except,
    );
  }

  private async ended(
    call: Call,
    { reason, userIds, wasPrepared }: ChangeOf<"ENDED">,
    conversation: CallConversation | undefined,
  ): Promise<void> {
    const { id, organizationId, conversationId } = call.state;
    await this.memory.forget(id);
    // Nobody else knew of it, or the conversation is gone, and with it who was in it.
    if (wasPrepared || conversation === undefined)
      await this.over(call, userIds, reason);
    else
      await this.clients.toConversation(organizationId, conversationId, {
        type: "CALL_ENDED",
        body: { callId: id, conversationId, reason },
      });
  }

  private async screen(
    { state }: Call,
    { userId, isShared }: ChangeOf<"SCREEN">,
  ): Promise<void> {
    const { id: callId, organizationId, conversationId, route } = state;
    const message = {
      type: "SCREEN_SHARING_CHANGED",
      body: { callId, userId, active: isShared },
    };
    if (route === "MEDIA_SERVER") {
      await this.clients.toConversation(
        organizationId,
        conversationId,
        message,
      );
      return;
    }
    const other = state.people.find((person) => person.userId !== userId);
    const connectionId =
      userId === state.startedBy
        ? state.calleeConnection
        : state.callerConnection;
    if (other !== undefined && connectionId !== undefined)
      await this.clients.toConnection(
        organizationId,
        { userId: other.userId, connectionId },
        message,
      );
  }
}

interface Audience {
  readonly conversation: CallConversation | undefined;
  readonly device: Device | undefined;
}
