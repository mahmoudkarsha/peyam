import { Injectable } from "@nestjs/common";
import {
  type CallSource,
  MediaRooms,
  type RoomAccess,
} from "../../media-server/index.js";
import type { CallPolicy } from "../../neighbours/index.js";
import type { Call } from "../domain/call.js";

/** Makes the way into the room of a call. */
@Injectable()
export class CallAccess {
  constructor(private readonly rooms: MediaRooms) {}

  /** For one person, with only what their organization allows. Whoever asks has checked that they are in the call. */
  async of(
    { state }: Call,
    userId: string,
    { videoEnabled, screenSharingEnabled }: CallPolicy,
  ): Promise<RoomAccess> {
    const sources: CallSource[] = [
      "MICROPHONE",
      ...(videoEnabled ? (["CAMERA"] as const) : []),
      ...(screenSharingEnabled ? (["SCREEN"] as const) : []),
    ];
    const place = { organizationId: state.organizationId, callId: state.id };
    return this.rooms.accessOf(place, userId, sources);
  }
}
