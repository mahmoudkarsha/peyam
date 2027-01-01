import type { CallPlace } from "../../domain/room-name.js";

/** What somebody can send in a call. */
export type CallSource = "MICROPHONE" | "CAMERA" | "SCREEN";

/** How one person gets into one room. */
export interface RoomAccess {
  readonly url: string;
  /** Never stored or logged. */
  readonly token: string;
  readonly expiresAt: Date;
}

/** Somebody who is connected to a room. The recorder isn't one of them. */
export interface RoomPerson {
  readonly userId: string;
  /** Another one each time they connect. */
  readonly connection: string;
}

/** What became of muting somebody. `WAS_OFF`: they are there, and sent nothing from that source. */
export type MuteOutcome = "MUTED" | "WAS_OFF" | "NOT_THERE";

/**
 * The rooms of the media server. Every call goes over the network, so no transaction is open.
 *
 * @throws MediaServerUnavailableError from each of them, when it isn't there or doesn't answer.
 */
export abstract class MediaRooms {
  /** Whether this server has a media server at all. */
  abstract readonly isThere: boolean;
  abstract create(place: CallPlace, maxPeople: number): Promise<void>;
  /** Everybody in it is out. Nothing happens when there is no such room. */
  abstract close(place: CallPlace): Promise<void>;
  /** Asks nobody: whoever has it can connect for 10 minutes, as this one person, and send only this. */
  abstract accessOf(
    place: CallPlace,
    userId: string,
    sources: readonly CallSource[],
  ): Promise<RoomAccess>;
  /** Undefined when there is no such room. */
  abstract peopleIn(
    place: CallPlace,
  ): Promise<readonly RoomPerson[] | undefined>;
  /** Nothing happens when they aren't connected. */
  abstract takeOut(place: CallPlace, userId: string): Promise<void>;
  /** Everything that they send from there. */
  abstract mute(
    place: CallPlace,
    userId: string,
    source: CallSource,
  ): Promise<MuteOutcome>;
}
