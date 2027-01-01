import { Injectable } from "@nestjs/common";
import {
  AccessToken,
  type ParticipantInfo,
  RoomServiceClient,
  TrackSource,
} from "livekit-server-sdk";
import {
  type CallSource,
  MediaRooms,
  type MuteOutcome,
  type RoomAccess,
  type RoomPerson,
} from "../../../application/ports/media-rooms.js";
import { MediaServerUnavailableError } from "../../../domain/media-server.errors.js";
import { type CallPlace, roomNameOf } from "../../../domain/room-name.js";
import {
  isMissing,
  type LiveKitAccount,
  LiveKitServer,
  PATIENCE,
  unavailable,
} from "./livekit-server.js";

/** How long a token lets somebody connect. It doesn't end a connection. */
const TOKEN_SECONDS = 600;
/** How long a room waits for the first person, and after the last one. */
const EMPTY_SECONDS = 30;

const SOURCES: Readonly<Record<CallSource, readonly TrackSource[]>> = {
  MICROPHONE: [TrackSource.MICROPHONE],
  CAMERA: [TrackSource.CAMERA],
  SCREEN: [TrackSource.SCREEN_SHARE, TrackSource.SCREEN_SHARE_AUDIO],
};

/** `ParticipantInfo.Kind.STANDARD`, which the library doesn't export. */
const PERSON = 0;

/** Whether it is a person and not a part of the media server, such as the recorder. */
export const isPerson = ({ kind }: ParticipantInfo): boolean =>
  (kind as number) === PERSON;

/** The rooms of LiveKit. Somebody is known there by the ID of their account, and by nothing else. */
@Injectable()
export class LiveKitMediaRooms extends MediaRooms {
  private readonly account: LiveKitAccount | undefined;
  private readonly rooms: RoomServiceClient | undefined;

  constructor({ account }: LiveKitServer) {
    super();
    this.account = account;
    if (account !== undefined)
      this.rooms = new RoomServiceClient(
        account.url,
        account.key,
        account.secret,
        PATIENCE,
      );
  }

  get isThere(): boolean {
    return this.account !== undefined;
  }

  async create(place: CallPlace, maxPeople: number): Promise<void> {
    await this.ask(async (rooms) =>
      rooms.createRoom({
        name: roomNameOf(place),
        emptyTimeout: EMPTY_SECONDS,
        departureTimeout: EMPTY_SECONDS,
        maxParticipants: maxPeople,
      }),
    );
  }

  async close(place: CallPlace): Promise<void> {
    await this.ask(async (rooms) => rooms.deleteRoom(roomNameOf(place)));
  }

  async accessOf(
    place: CallPlace,
    userId: string,
    sources: readonly CallSource[],
  ): Promise<RoomAccess> {
    if (this.account === undefined) throw new MediaServerUnavailableError();
    const { key, secret, publicUrl } = this.account;
    const token = new AccessToken(key, secret, {
      identity: userId,
      ttl: TOKEN_SECONDS,
    });
    token.addGrant({
      roomJoin: true,
      room: roomNameOf(place),
      canSubscribe: true,
      canPublish: true,
      canPublishSources: sources.flatMap((source) => SOURCES[source]),
      canPublishData: false,
      canUpdateOwnMetadata: false,
    });
    return {
      url: publicUrl,
      token: await token.toJwt(),
      expiresAt: new Date(Date.now() + TOKEN_SECONDS * 1000),
    };
  }

  async peopleIn(place: CallPlace): Promise<RoomPerson[] | undefined> {
    const name = roomNameOf(place);
    // Without a room, the list of people is empty and not missing.
    const found = await this.ask(async (rooms) => rooms.listRooms([name]));
    if (found === undefined || found.length === 0) return undefined;
    const people = await this.ask(async (rooms) =>
      rooms.listParticipants(name),
    );
    return people
      ?.filter(isPerson)
      .map(({ identity, sid }) => ({ userId: identity, connection: sid }));
  }

  async takeOut(place: CallPlace, userId: string): Promise<void> {
    if ((await this.find(place, userId)) === undefined) return;
    await this.ask(async (rooms) =>
      rooms.removeParticipant(roomNameOf(place), userId),
    );
  }

  async mute(
    place: CallPlace,
    userId: string,
    source: CallSource,
  ): Promise<MuteOutcome> {
    const person = await this.find(place, userId);
    if (person === undefined) return "NOT_THERE";
    const tracks = person.tracks.filter(
      (track) => !track.muted && SOURCES[source].includes(track.source),
    );
    const muted = await Promise.all(
      tracks.map(async ({ sid }) => this.muteTrack(place, userId, sid)),
    );
    return muted.includes(true) ? "MUTED" : "WAS_OFF";
  }

  /** False when it ended in the meantime. */
  private async muteTrack(
    place: CallPlace,
    userId: string,
    track: string,
  ): Promise<boolean> {
    const done = await this.ask(async (rooms) => {
      await rooms.mutePublishedTrack(roomNameOf(place), userId, track, true);
      return true;
    });
    return done === true;
  }

  /** LiveKit answers `503` when it is asked to do something with somebody who isn't connected, so look first. */
  private async find(
    place: CallPlace,
    userId: string,
  ): Promise<ParticipantInfo | undefined> {
    return this.ask(async (rooms) =>
      rooms.getParticipant(roomNameOf(place), userId),
    );
  }

  /** Undefined when what was asked about isn't there. */
  private async ask<Answer>(
    question: (rooms: RoomServiceClient) => Promise<Answer>,
  ): Promise<Answer | undefined> {
    if (this.rooms === undefined) throw new MediaServerUnavailableError();
    try {
      return await question(this.rooms);
    } catch (error) {
      if (isMissing(error)) return undefined;
      throw unavailable(error);
    }
  }
}
