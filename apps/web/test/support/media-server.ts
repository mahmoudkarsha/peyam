import { act } from "@testing-library/react";
import type { FakeTrack } from "./calls";

type Listener = (...given: never[]) => void;

/** Something that somebody sends, as the library of the media server describes it. */
export interface FakePublication {
  source: string;
  isMuted: boolean;
  track?: object;
  videoTrack?: object;
}

const kinds = {
  camera: "video",
  screen_share: "video",
  screen_share_audio: "audio",
  microphone: "audio",
};

/** What arrives of somebody. */
export function track(source: keyof typeof kinds) {
  return {
    sid: `track-${source}`,
    kind: kinds[source],
    mediaStreamTrack: {},
    attach: () => {},
    detach: () => {},
  };
}

/** Somebody else in the room. */
export function person(identity: string, kind = 0) {
  const sent = new Map<string, FakePublication>();
  return {
    identity,
    kind,
    isLocal: false,
    isMicrophoneEnabled: true,
    getTrackPublication: (source: string) => sent.get(source),
    sends(source: "camera" | "screen_share", isMuted = false) {
      const made = track(source);
      sent.set(source, { source, isMuted, track: made, videoTrack: made });
      return made;
    },
    /** Takes it back. */
    stops: (source: "camera" | "screen_share") => sent.delete(source),
  };
}

/** The room of the media server, as far as the app uses it. */
export class FakeRoom {
  static all: FakeRoom[] = [];
  static isReachable = true;
  static get last(): FakeRoom {
    const room = FakeRoom.all.at(-1);
    if (!room) throw new Error("No room was entered");
    return room;
  }

  access: string[] = [];
  isLeft = false;
  readonly remoteParticipants = new Map<string, ReturnType<typeof person>>();
  readonly sent = new Map<string, FakeTrack>();
  readonly muted = new Set<string>();
  #listeners = new Map<string, Listener[]>();

  readonly localParticipant = {
    identity: "me",
    isLocal: true,
    getTrackPublication: (source: string) =>
      this.sent.has(source)
        ? {
            source,
            track: source,
            mute: () => this.muted.add(source),
            unmute: () => this.muted.delete(source),
          }
        : undefined,
    publishTrack: (given: FakeTrack, { source }: { source: string }) => {
      this.sent.set(source, given);
      return Promise.resolve();
    },
    unpublishTrack: (source: string) => {
      this.sent.delete(source);
      return Promise.resolve();
    },
  };

  constructor() {
    FakeRoom.all.push(this);
  }
  connect(...access: string[]) {
    this.access = access;
    return FakeRoom.isReachable
      ? Promise.resolve()
      : Promise.reject(new Error(`no way to ${access.join(" ")}`));
  }
  disconnect() {
    this.isLeft = true;
    return Promise.resolve();
  }
  on(event: string, listener: Listener) {
    this.#listeners.set(event, [
      ...(this.#listeners.get(event) ?? []),
      listener,
    ]);
    return this;
  }
  removeAllListeners() {
    this.#listeners.clear();
  }

  /** The library tells the app something. */
  tells(event: string, ...given: unknown[]) {
    act(() => {
      for (const listener of this.#listeners.get(event) ?? [])
        listener(...(given as never[]));
    });
  }
}

/** In place of `livekit-client`, with its own names for everything that the app looks at. */
export const mediaServerLibrary = {
  Room: FakeRoom,
  setLogLevel: () => {},
  ParticipantKind: { STANDARD: 0, EGRESS: 2 },
  Track: {
    Source: {
      Microphone: "microphone",
      Camera: "camera",
      ScreenShare: "screen_share",
      ScreenShareAudio: "screen_share_audio",
    },
    Kind: { Audio: "audio", Video: "video" },
  },
  RoomEvent: new Proxy(
    {},
    { get: (_, name) => (typeof name === "string" ? name : undefined) },
  ),
  DisconnectReason: {
    DUPLICATE_IDENTITY: 2,
    PARTICIPANT_REMOVED: 4,
    ROOM_DELETED: 5,
    ROOM_CLOSED: 10,
  },
};
