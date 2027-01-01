import { Injectable, Logger } from "@nestjs/common";
import { EachOrganization } from "@/shared/jobs/each-organization.js";
import {
  MediaRooms,
  MediaServerUnavailableError,
  type RoomPerson,
} from "../../media-server/index.js";
import {
  CallClients,
  CallConversations,
  CallMembers,
} from "../../neighbours/index.js";
import { CallRecorder } from "../../recordings/index.js";
import type { Call } from "../domain/call.js";
import {
  CONNECTING_MS,
  LONGEST_MS,
  LOOK_MS,
  PREPARATION_MS,
} from "../domain/call-rules.js";
import { CallAftermath } from "./call-aftermath.js";
import { CallChanges, type CallOf } from "./call-changes.js";
import { CallJob, type WatchData } from "./call-jobs.js";
import { CallRepository } from "./ports/call.repository.js";
import { SeenEvents } from "./ports/seen-events.js";

const DAY_MS = 24 * 60 * 60_000;
const ROWS_AT_ONCE = 500;

/**
 * Looks whether a call still goes on, in case nobody said that it doesn't: an event got lost, a copy of the app died with the connections
 * that it had, or somebody lost the right to be there. So no call goes on for ever.
 */
@Injectable()
export class CallWatch {
  private readonly logger = new Logger(CallWatch.name);

  // oxlint-disable-next-line max-params -- Nest gives each by itself
  constructor(
    private readonly calls: CallRepository,
    private readonly changes: CallChanges,
    private readonly aftermath: CallAftermath,
    private readonly rooms: MediaRooms,
    private readonly recorder: CallRecorder,
    private readonly clients: CallClients,
    private readonly conversations: CallConversations,
    private readonly members: CallMembers,
    private readonly seen: SeenEvents,
    private readonly organizations: EachOrganization,
  ) {}

  /** One round. The next one is planned first, so that a round that fails is not the last one. */
  async round(of: CallOf, round: number): Promise<void> {
    const isMine = await this.changes.inOrganization(
      of.organizationId,
      async () => {
        if (!(await this.calls.takeRound(of.callId, round))) return false;
        await this.aftermath.plan(of.callId, CallJob.WATCH, {
          inMs: LOOK_MS,
          data: { round: round + 1 } satisfies WatchData,
        });
        return true;
      },
    );
    if (isMine) await this.look(of);
  }

  async look(of: CallOf): Promise<void> {
    const call = await this.changes.inOrganization(
      of.organizationId,
      async () => this.calls.find(of.callId),
    );
    if (call === undefined || call.isOver) return;
    const age = Date.now() - call.state.startedAt.getTime();
    if (call.state.status === "PREPARED") {
      if (age > PREPARATION_MS) await this.end(of, "FAILED");
    } else if (age > LONGEST_MS) await this.end(of, "ENDED");
    else {
      await this.lookAtPeople(call, of);
      if (call.state.route === "DIRECT") await this.lookAtConnections(call, of);
      else await this.lookAtRoom(call, of);
    }
  }

  /** Every hour: what the jobs of a call missed, and what nobody needs any more. */
  async sweep(): Promise<void> {
    await this.organizations.run(async (organizationId) => {
      const unfinished = await this.changes.inOrganization(
        organizationId,
        async () => this.calls.unfinished(),
      );
      for (const callId of unfinished)
        // oxlint-disable-next-line no-await-in-loop -- one after the other is fast enough
        await this.look({ organizationId, callId });
      await this.clean(organizationId, new Date(Date.now() - DAY_MS));
    });
  }

  private async clean(organizationId: string, before: Date): Promise<void> {
    let removed: number;
    do {
      // oxlint-disable-next-line no-await-in-loop -- until nothing is left
      removed = await this.changes.inOrganization(organizationId, async () =>
        Math.max(
          await this.calls.removeEnded(before, ROWS_AT_ONCE),
          await this.seen.forget(before, ROWS_AT_ONCE),
        ),
      );
    } while (removed === ROWS_AT_ONCE);
  }

  private async end(of: CallOf, reason: "ENDED" | "FAILED"): Promise<void> {
    await this.changes.changeIfThere(of, (call) => {
      call.end(reason, new Date());
    });
  }

  /** Who left the conversation or the organization, or has no login any more. */
  private async lookAtPeople(
    { state, joined }: Call,
    of: CallOf,
  ): Promise<void> {
    const { organizationId, conversationId } = state;
    const conversation = await this.conversations.get(
      organizationId,
      conversationId,
    );
    if (conversation === undefined) {
      await this.changes.changeIfThere(of, (call) => {
        call.end("ENDED_BY_MODERATOR", new Date());
      });
      return;
    }
    const gone = new Set([
      ...state.people
        .map(({ userId }) => userId)
        .filter((userId) => !conversation.memberIds.includes(userId)),
      ...(await this.members.goneAmong(organizationId, joined)),
    ]);
    if (gone.size > 0)
      await this.changes.changeIfThere(of, (call) => {
        for (const userId of gone) call.leave(userId, new Date());
      });
  }

  /** A connection whose copy of the app died never said that it is gone. */
  private async lookAtConnections({ state }: Call, of: CallOf): Promise<void> {
    const { callerConnection, calleeConnection, startedBy } = state;
    const other = state.people.find(({ userId }) => userId !== startedBy);
    const sides = [
      { userId: startedBy, connectionId: callerConnection },
      { userId: other?.userId, connectionId: calleeConnection },
    ];
    for (const { userId, connectionId } of sides)
      if (
        userId !== undefined &&
        connectionId !== undefined &&
        // oxlint-disable-next-line no-await-in-loop -- there are two
        !(await this.clients.isOpen(of.organizationId, {
          userId,
          connectionId,
        }))
      )
        // oxlint-disable-next-line no-await-in-loop
        await this.changes.changeIfThere(of, (call) => {
          call.connectionLost(connectionId, new Date());
        });
  }

  private async lookAtRoom({ state }: Call, of: CallOf): Promise<void> {
    try {
      const people = await this.rooms.peopleIn(of);
      if (people !== undefined) await this.compare(of, people);
      else if (Date.now() - state.startedAt.getTime() > CONNECTING_MS)
        await this.end(of, "FAILED");
      if (state.recorded) await this.recorder.check(of, { isCallOver: false });
    } catch (error) {
      // The call may well go on without our seeing it, and 4 hours are the end in any case.
      if (!(error instanceof MediaServerUnavailableError)) throw error;
      this.logger.warn(
        { callId: of.callId },
        "the media server couldn't say who is in a call",
      );
    }
  }

  private async compare(
    of: CallOf,
    people: readonly RoomPerson[],
  ): Promise<void> {
    const connections = new Map(
      people.map(({ userId, connection }) => [userId, connection]),
    );
    const call = await this.changes.changeIfThere(of, (goingOn) => {
      goingOn.compareWithRoom(connections, new Date());
    });
    for (const userId of connections.keys())
      if (call?.isJoined(userId) === false)
        // oxlint-disable-next-line no-await-in-loop -- rarely more than one
        await this.rooms.takeOut(of, userId);
  }
}
