import { randomUUID } from "node:crypto";
import type { Readable } from "node:stream";
import { MediaServerUnavailableError } from "@/contexts/calls/features/media-server/domain/media-server.errors.js";
import {
  type CallPlace,
  roomNameOf,
} from "@/contexts/calls/features/media-server/domain/room-name.js";
import {
  type CallSource,
  MediaRooms,
  type MuteOutcome,
  type RoomAccess,
  type RoomPerson,
} from "@/contexts/calls/features/media-server/application/ports/media-rooms.js";
import {
  Recorder,
  type RecorderReport,
  type RecordingOrder,
} from "@/contexts/calls/features/media-server/application/ports/recorder.js";
import { RecordingSpace } from "@/contexts/calls/features/recordings/application/ports/recording-space.js";
import type { Space } from "@/contexts/calls/features/recordings/domain/recording-space.js";
import { FakeFileStorage } from "../fakes/fake-file-storage.js";

/** Rooms in memory. */
export class FakeRooms extends MediaRooms {
  isThere = true;
  answers = true;
  readonly rooms = new Map<string, RoomPerson[]>();
  readonly accesses: {
    readonly userId: string;
    readonly sources: readonly CallSource[];
  }[] = [];
  readonly takenOut: string[] = [];
  readonly muted: { readonly userId: string; readonly source: CallSource }[] =
    [];

  async create(place: CallPlace): Promise<void> {
    await this.ready();
    this.rooms.set(roomNameOf(place), []);
  }

  async close(place: CallPlace): Promise<void> {
    await this.ready();
    this.rooms.delete(roomNameOf(place));
  }

  accessOf(
    place: CallPlace,
    userId: string,
    sources: readonly CallSource[],
  ): Promise<RoomAccess> {
    this.accesses.push({ userId, sources });
    return Promise.resolve({
      url: "wss://media.test",
      token: `token-of-${userId}-for-${roomNameOf(place)}`,
      expiresAt: new Date(Date.now() + 600_000),
    });
  }

  async peopleIn(place: CallPlace): Promise<readonly RoomPerson[] | undefined> {
    await this.ready();
    return this.rooms.get(roomNameOf(place));
  }

  async takeOut(place: CallPlace, userId: string): Promise<void> {
    await this.ready();
    this.takenOut.push(userId);
    const room = roomNameOf(place);
    const left = this.rooms.get(room)?.filter((one) => one.userId !== userId);
    if (left !== undefined) this.rooms.set(room, left);
  }

  /** Who is connected sends everything, until it is muted here. */
  async mute(
    place: CallPlace,
    userId: string,
    source: CallSource,
  ): Promise<MuteOutcome> {
    await this.ready();
    const people = this.rooms.get(roomNameOf(place)) ?? [];
    if (!people.some((one) => one.userId === userId)) return "NOT_THERE";
    if (this.muted.some((o) => o.userId === userId && o.source === source))
      return "WAS_OFF";
    this.muted.push({ userId, source });
    return "MUTED";
  }

  /** Somebody is connected to a room. */
  enter(
    place: CallPlace,
    userId: string,
    connection: string = randomUUID(),
  ): string {
    const room = roomNameOf(place);
    this.rooms.set(room, [
      ...(this.rooms.get(room) ?? []),
      { userId, connection },
    ]);
    return connection;
  }

  private ready(): Promise<void> {
    return this.answers
      ? Promise.resolve()
      : Promise.reject(new MediaServerUnavailableError());
  }
}

/** A recorder that writes nothing, and says what a test wants. */
export class FakeRecorder extends Recorder {
  isThere = true;
  starts = true;
  readonly orders: RecordingOrder[] = [];
  readonly stopped: string[] = [];
  readonly reports = new Map<string, RecorderReport>();

  start(order: RecordingOrder): Promise<string> {
    if (!this.starts) return Promise.reject(new MediaServerUnavailableError());
    this.orders.push(order);
    const reference = `EG_${randomUUID()}`;
    this.reports.set(reference, { state: "RUNNING" });
    return Promise.resolve(reference);
  }

  stop(reference: string): Promise<void> {
    this.stopped.push(reference);
    return Promise.resolve();
  }

  ask(reference: string): Promise<RecorderReport | undefined> {
    return Promise.resolve(this.reports.get(reference));
  }
}

/** A disk that is as full as a test says. */
export class FakeSpace extends RecordingSpace {
  usedPercent = 40;

  measure(): Promise<Space> {
    return Promise.resolve({
      usedPercent: this.usedPercent,
      urgentPercent: 90,
    });
  }
}

/** Files in memory, of which one that isn't there is missing as in the real storage. */
export class FakeStorage extends FakeFileStorage {
  /** The recorder has written a film. */
  film(key: string): void {
    this.files.set(key, Buffer.from("film"));
  }

  override downloadUrl(key: string, name?: string): Promise<string> {
    return Promise.resolve(
      `http://storage.test/${key}?as=attachment&name=${String(name)}`,
    );
  }

  override viewUrl(key: string, name?: string): Promise<string> {
    return Promise.resolve(
      `http://storage.test/${key}?as=inline&name=${String(name)}`,
    );
  }

  override get(key: string): Promise<Readable> {
    if (this.files.has(key)) return super.get(key);
    const missing = new Error("There is no such file");
    missing.name = "NoSuchKey";
    return Promise.reject(missing);
  }
}
