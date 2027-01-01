import { Injectable } from "@nestjs/common";
import { MediaRooms } from "../../media-server/index.js";
import { CallMessages } from "../../neighbours/index.js";
import { CallRecorder } from "../../recordings/index.js";
import type { Call } from "../domain/call.js";
import { CallAnnouncer } from "./call-announcer.js";
import { CallChanges, type CallOf } from "./call-changes.js";
import { CallRepository } from "./ports/call.repository.js";

/** What jobs do for a call when its time has come, and when it is over. Each of them can come twice. */
@Injectable()
export class CallClock {
  // oxlint-disable-next-line max-params -- Nest gives each by itself
  constructor(
    private readonly calls: CallRepository,
    private readonly changes: CallChanges,
    private readonly announcer: CallAnnouncer,
    private readonly rooms: MediaRooms,
    private readonly recorder: CallRecorder,
    private readonly messages: CallMessages,
  ) {}

  /** No offer came, or the media server never answered. Nothing stays of it. */
  async drop(of: CallOf): Promise<void> {
    await this.changes.changeIfThere(of, (call) => {
      if (call.state.status === "PREPARED") call.end("FAILED", new Date());
    });
  }

  async stopRinging(of: CallOf): Promise<void> {
    await this.changes.changeIfThere(of, (call) => {
      call.stopWaiting(new Date());
    });
  }

  async endLong(of: CallOf): Promise<void> {
    await this.changes.changeIfThere(of, (call) => {
      call.end("ENDED", new Date());
    });
  }

  async tellPeople(of: CallOf): Promise<void> {
    const call = await this.find(of);
    if (call !== undefined) await this.announcer.tellPeople(call);
  }

  /** One message for each call. */
  async writeMessage(of: CallOf): Promise<void> {
    const call = await this.find(of);
    if (call?.state.endedAt === undefined) return;
    const { organizationId, callId } = of;
    const { conversationId, startedBy, video, answeredAt, endedAt } =
      call.state;
    const recorded = await this.recorder.isReady(of);
    await this.messages.write(organizationId, {
      callId,
      conversationId,
      startedByUserId: startedBy,
      video,
      outcome: answeredAt === undefined ? "MISSED" : "COMPLETED",
      durationSeconds:
        answeredAt === undefined
          ? 0
          : Math.round((endedAt.getTime() - answeredAt.getTime()) / 1000),
      recorded,
      endedAt,
    });
    // The recording can have become ready while there was no message to mark yet.
    if (!recorded && (await this.recorder.isReady(of)))
      await this.messages.markRecorded(organizationId, callId);
  }

  /** The recorder first: it writes the end of the file while the room is still there. */
  async close(of: CallOf): Promise<void> {
    // Calls were switched off since then, and nobody answers any more.
    if (!this.rooms.isThere) return;
    const call = await this.find(of);
    if (call?.state.recorded === true)
      await (call.state.answeredAt === undefined
        ? this.recorder.discard(of)
        : this.recorder.stop(of));
    await this.rooms.close(of);
  }

  async takeOut(of: CallOf, userId: string): Promise<void> {
    // They may be back by now.
    if ((await this.find(of))?.isJoined(userId) !== true)
      await this.rooms.takeOut(of, userId);
  }

  async stopScreen(of: CallOf, userId: string): Promise<void> {
    if ((await this.find(of))?.state.screenSharedBy !== userId)
      await this.rooms.mute(of, userId, "SCREEN");
  }

  private async find({
    organizationId,
    callId,
  }: CallOf): Promise<Call | undefined> {
    return this.changes.inOrganization(organizationId, async () =>
      this.calls.find(callId),
    );
  }
}
