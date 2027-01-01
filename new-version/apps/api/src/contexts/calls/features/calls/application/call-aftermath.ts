import { Injectable } from "@nestjs/common";
import { EventPublisher } from "@/shared/events/event-publisher.js";
import { Outbox } from "@/shared/messaging/outbox.js";
import {
  CallRinging,
  CallStoppedRinging,
} from "../../../shared/integration-events.js";
import { CallRecorder } from "../../recordings/index.js";
import type { Call } from "../domain/call.js";
import type { CallChange } from "../domain/call.changes.js";
import { LONGEST_MS, LOOK_MS, RINGS_MS } from "../domain/call-rules.js";
import { CallJob, type PersonData, type WatchData } from "./call-jobs.js";

/** What follows from a change and must not get lost: jobs, and events for other areas. All of it is saved with the change. */
@Injectable()
export class CallAftermath {
  constructor(
    private readonly outbox: Outbox,
    private readonly events: EventPublisher,
    private readonly recorder: CallRecorder,
  ) {}

  /** A job about a call. Inside a transaction. */
  async plan(
    callId: string,
    name: string,
    { inMs, data = {} }: { inMs?: number; data?: object } = {},
  ): Promise<void> {
    await this.outbox.add({
      kind: "job",
      name,
      subject: callId,
      data,
      ...(inMs === undefined ? {} : { sendAt: new Date(Date.now() + inMs) }),
    });
  }

  /** Inside the transaction of the change. */
  async follow(call: Call, changes: readonly CallChange[]): Promise<void> {
    for (const change of changes)
      // oxlint-disable-next-line no-await-in-loop -- one transaction has one connection
      await this.followOne(call, change);
  }

  private async followOne(call: Call, change: CallChange): Promise<void> {
    const { id, organizationId, route } = call.state;
    switch (change.kind) {
      case "RANG":
        return this.began(call, change.userIds);
      case "STOPPED_RINGING":
        return this.events.publishReliably([
          new CallStoppedRinging(organizationId, id, change.userIds),
        ]);
      case "PEOPLE":
        if (call.state.recorded)
          await this.recorder.setPeople(
            { organizationId, callId: id },
            call.everJoined,
          );
        return undefined;
      case "OUT":
      case "SCREEN_TAKEN":
        if (route === "MEDIA_SERVER")
          await this.plan(
            id,
            change.kind === "OUT" ? CallJob.TAKE_OUT : CallJob.STOP_SCREEN,
            { data: { userId: change.userId } satisfies PersonData },
          );
        return undefined;
      case "SCREEN":
        return undefined;
      case "ENDED":
        return this.ended(call, change);
    }
  }

  private async began(
    { state }: Call,
    calledUserIds: readonly string[],
  ): Promise<void> {
    await this.plan(state.id, CallJob.STOP_RINGING, { inMs: RINGS_MS });
    await this.plan(state.id, CallJob.END_LONG, { inMs: LONGEST_MS });
    await this.plan(state.id, CallJob.WATCH, {
      inMs: LOOK_MS,
      data: { round: 0 } satisfies WatchData,
    });
    if (calledUserIds.length > 0)
      await this.events.publishReliably([
        new CallRinging(
          state.organizationId,
          {
            callId: state.id,
            conversationId: state.conversationId,
            callerUserId: state.startedBy,
            route: state.route,
            video: state.video,
            recorded: state.recorded,
          },
          calledUserIds,
          new Date().toISOString(),
        ),
      ]);
  }

  private async ended(
    { state }: Call,
    { userIds, wasPrepared }: Extract<CallChange, { kind: "ENDED" }>,
  ): Promise<void> {
    if (!wasPrepared) {
      await this.plan(state.id, CallJob.WRITE_MESSAGE);
      await this.events.publishReliably([
        new CallStoppedRinging(state.organizationId, state.id, userIds),
      ]);
    }
    if (state.route === "MEDIA_SERVER")
      await this.plan(state.id, CallJob.CLOSE);
  }
}
