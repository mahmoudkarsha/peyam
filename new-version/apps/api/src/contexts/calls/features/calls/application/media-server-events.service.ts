import { Injectable } from "@nestjs/common";
import {
  type CallPlace,
  type MediaEvent,
  MediaEvents,
  MediaRooms,
  MediaServerUnavailableError,
  placeOfRoom,
} from "../../media-server/index.js";
import { CallRecorder } from "../../recordings/index.js";
import { MediaServerEventMismatchError } from "../domain/call.errors.js";
import type { Call } from "../domain/call.js";
import { CallChanges } from "./call-changes.js";
import { CallMemory } from "./ports/call-memory.js";
import { SeenEvents } from "./ports/seen-events.js";

type PersonEvent = Exclude<MediaEvent, { kind: "RECORDER" }>;

/** Takes over what the media server says: who is really there, who shows their screen, and how the recorder does. */
@Injectable()
export class MediaServerEvents {
  // oxlint-disable-next-line max-params -- Nest gives each by itself
  constructor(
    private readonly events: MediaEvents,
    private readonly rooms: MediaRooms,
    private readonly changes: CallChanges,
    private readonly recorder: CallRecorder,
    private readonly memory: CallMemory,
    private readonly seen: SeenEvents,
  ) {}

  /**
   * The same event again changes nothing, and neither does one of a room that isn't ours.
   *
   * @param body - Exactly as it came: the signature covers it.
   * @throws MediaServerUnavailableError, MediaServerSignatureInvalidError, ValidationFailedError
   * @throws MediaServerEventMismatchError
   */
  async receive(
    body: Buffer,
    authorization: string | undefined,
  ): Promise<void> {
    const { key, room, event } = await this.events.read(body, authorization);
    const place = placeOfRoom(room);
    if (place === undefined || event === undefined) return;
    const owner = await this.memory.ownerOf(place.callId);
    if (owner === undefined) return;
    if (owner !== place.organizationId)
      throw new MediaServerEventMismatchError();
    // A report of the recorder that comes twice changes nothing, and it can come long after the end of the call.
    if (event.kind === "RECORDER")
      await this.recorder.report(place, event.reference, event.report);
    else await this.takeOver(place, key, event);
  }

  private async takeOver(
    place: CallPlace,
    key: string,
    event: PersonEvent,
  ): Promise<void> {
    let isStranger = false;
    await this.changes.changeIfThere(place, async (call) => {
      if (await this.seen.isNew(place.organizationId, key))
        isStranger = !apply(call, event);
    });
    if (isStranger && "userId" in event)
      await this.takeOut(place, event.userId);
  }

  /** Their token is still good for some minutes, and they have no place in the call (any more). */
  private async takeOut(place: CallPlace, userId: string): Promise<void> {
    try {
      await this.rooms.takeOut(place, userId);
    } catch (error) {
      // The job that watches the call does it a little later.
      if (!(error instanceof MediaServerUnavailableError)) throw error;
    }
  }
}

/** False when somebody is connected who shouldn't be. */
function apply(call: Call, event: PersonEvent): boolean {
  const at = new Date();
  switch (event.kind) {
    case "CONNECTED":
      return call.connected(event.userId, event.connection, at);
    case "DISCONNECTED":
      call.disconnected(event.userId, event.connection, {
        at,
        onPurpose: event.onPurpose,
      });
      return true;
    case "SCREEN_STARTED":
      if (!call.isJoined(event.userId)) return false;
      call.shareScreen(event.userId, event.track);
      return true;
    case "SCREEN_STOPPED":
      call.stopSharing(event.userId, event.track);
      return true;
    case "ROOM_CLOSED":
      // Whoever hung up is out already, so these people lost their connection.
      call.end("FAILED", at);
      return true;
  }
}
