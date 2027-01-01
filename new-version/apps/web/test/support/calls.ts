import { act } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { vi } from "vitest";
import type {
  LiveConnection,
  LiveListener,
} from "../../src/shared/live/connection";
import type { ServerEvent } from "../../src/shared/live/messages";
import { LiveRefusal } from "../../src/shared/live/refusal";
import { SETTINGS } from "./administration";
import { server } from "./server";

export const ME = {
  userId: "44444444-4444-4444-8444-444444444444",
  name: "Rojda Aram",
};
export const DILAN = {
  userId: "55555555-5555-4555-8555-555555555555",
  name: "Dilan Ferat",
};
export const PAIR_ID = "a1a1a1a1-a1a1-4a1a-8a1a-a1a1a1a1a1a1";
export const GROUP_ID = "b2b2b2b2-b2b2-4b2b-8b2b-b2b2b2b2b2b2";
export const CALL_ID = "c3c3c3c3-c3c3-4c3c-8c3c-c3c3c3c3c3c3";

/** The server of the live connection, as the test plays it. */
const played: {
  sent: { type: string; body: unknown }[];
  answers: Record<string, object | string>;
  listener?: LiveListener;
} = { sent: [], answers: {} };

/** A track of a microphone, a camera or a screen, which knows whether its light is on. */
export class FakeTrack extends EventTarget {
  readonly id = crypto.randomUUID();
  enabled = true;
  contentHint = "";
  readyState: "live" | "ended" = "live";
  readonly kind: "audio" | "video";

  constructor(kind: "audio" | "video") {
    super();
    this.kind = kind;
  }

  stop() {
    this.readyState = "ended";
  }
}

/** The browser's connection to the other side, as far as the app uses it. */
export class FakePeer {
  static all: FakePeer[] = [];
  static get last(): FakePeer {
    const peer = FakePeer.all.at(-1);
    if (!peer) throw new Error("No connection was opened");
    return peer;
  }

  connectionState = "new";
  localDescription: { sdp: string } | null = null;
  remote: { type: string; sdp: string } | undefined;
  readonly candidates: unknown[] = [];
  readonly sent = new Map<string, FakeTrack | null>();
  readonly configuration: unknown;
  onconnectionstatechange: (() => void) | null = null;
  onicecandidate: ((event: { candidate: unknown }) => void) | null = null;
  ontrack: ((event: { track: FakeTrack }) => void) | null = null;
  #transceivers: object[] = [];

  constructor(configuration: unknown) {
    this.configuration = configuration;
    FakePeer.all.push(this);
  }

  addTransceiver(given: FakeTrack | "audio" | "video") {
    const kind = typeof given === "string" ? given : given.kind;
    this.sent.set(kind, typeof given === "string" ? null : given);
    const transceiver = {
      direction: "sendrecv",
      receiver: { track: new FakeTrack(kind) },
      sender: {
        replaceTrack: (track: FakeTrack | null) => {
          this.sent.set(kind, track);
          return Promise.resolve();
        },
      },
    };
    this.#transceivers.push(transceiver);
    return transceiver;
  }
  getTransceivers = () => this.#transceivers;
  setLocalDescription() {
    this.localDescription = { sdp: this.remote ? "my answer" : "my offer" };
    this.onicecandidate?.({
      candidate: {
        toJSON: () => ({
          candidate: "mine",
          sdpMid: "0",
          usernameFragment: "u",
        }),
      },
    });
    return Promise.resolve();
  }
  setRemoteDescription(description: { type: string; sdp: string }) {
    this.remote = description;
    if (description.type === "offer") {
      this.addTransceiver("audio");
      this.addTransceiver("video");
    }
    return Promise.resolve();
  }
  addIceCandidate(candidate: unknown) {
    this.candidates.push(candidate);
    return Promise.resolve();
  }
  /** So many pictures arrived from the other side; while `isFilmed`, one more at each look. */
  #frames = 0;
  isFilmed = false;
  getStats() {
    if (this.isFilmed) this.#frames += 1;
    return Promise.resolve(
      new Map<string, object>([
        [
          "pictures",
          { type: "inbound-rtp", kind: "video", framesReceived: this.#frames },
        ],
      ]),
    );
  }
  close() {
    this.connectionState = "closed";
  }

  /** The browser says that the state changed. */
  becomes(state: string) {
    act(() => {
      this.connectionState = state;
      this.onconnectionstatechange?.();
    });
  }
}

/** The devices of the browser. Each test may change what they answer. */
export const devices = {
  opened: [] as FakeTrack[],
  getUserMedia:
    vi.fn<(wanted: MediaStreamConstraints) => Promise<MediaStream>>(),
  getDisplayMedia: vi.fn<(wanted: object) => Promise<MediaStream>>(),
};

/** How many of them are on now. */
export const lights = () =>
  devices.opened.filter(({ readyState }) => readyState === "live").length;

/** A stream with new tracks, as the browser gives it. */
export function stream(...kinds: ("audio" | "video")[]): MediaStream {
  const tracks = kinds.map((kind) => new FakeTrack(kind));
  devices.opened.push(...tracks);
  return { getTracks: () => tracks } as unknown as MediaStream;
}

/** Gives the browser of the tests microphone, camera, screen and connections. */
export function withDevices(): void {
  devices.opened = [];
  FakePeer.all = [];
  devices.getUserMedia
    .mockReset()
    .mockImplementation(({ audio }) =>
      Promise.resolve(stream(audio === undefined ? "video" : "audio")),
    );
  devices.getDisplayMedia
    .mockReset()
    .mockImplementation(() => Promise.resolve(stream("video")));
  vi.stubGlobal("RTCPeerConnection", FakePeer);
  // Nothing looks into it: what plays it is a stand-in too.
  vi.stubGlobal("MediaStream", EventTarget);
  Object.defineProperty(navigator, "mediaDevices", {
    configurable: true,
    value: Object.assign(new EventTarget(), {
      getUserMedia: devices.getUserMedia,
      getDisplayMedia: devices.getDisplayMedia,
      enumerateDevices: () =>
        Promise.resolve([
          { kind: "audioinput", deviceId: "m1", label: "Headset" },
          { kind: "audioinput", deviceId: "m2", label: "" },
          { kind: "videoinput", deviceId: "v1", label: "Webcam" },
        ]),
    }),
  });
  HTMLMediaElement.prototype.play = vi.fn(() => Promise.resolve());
  HTMLMediaElement.prototype.pause = vi.fn();
}

/** The live connection of the tests: what the app sent, and what the server answers. */
export function withLive(
  answers: Record<string, object | string> = {},
): { type: string; body: unknown }[] {
  const sent: { type: string; body: unknown }[] = [];
  played.sent = sent;
  played.answers = answers;
  return sent;
}

/** Takes the place of `openLiveConnection`: online at once, and the test plays the played. */
export function openFakeLive(listener: LiveListener): LiveConnection {
  const { sent, answers } = played;
  played.listener = listener;
  listener.onState({ status: "online" });
  return {
    isOnline: () => true,
    retry: () => {},
    stop: () => {},
    send: (type: string, body: unknown) => {
      sent.push({ type, body });
      const answer = answers[type] ?? {};
      return typeof answer === "string"
        ? Promise.reject(new LiveRefusal(answer))
        : // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- each test says what its server answers
          Promise.resolve(answer as never);
    },
  };
}

/** The server says something over the live connection. */
export function says(event: ServerEvent): void {
  act(() => {
    played.listener?.onEvent(event);
  });
}

/** A call as the server describes it: Dilan rings, directly. */
export function call(change: object = {}) {
  return {
    id: CALL_ID,
    conversationId: PAIR_ID,
    route: "DIRECT" as const,
    status: "RINGING" as const,
    myState: "RINGING" as const,
    video: false,
    recorded: false,
    startedBy: DILAN,
    participants: [DILAN],
    offer: "their offer",
    startedAt: "2026-12-31T10:00:00Z",
    ...change,
  };
}

const pastCall = (
  id: string,
  startedBy: object,
  of: { id: string; type: string; name?: string; otherMember?: object },
  callOf: object = {},
) => ({
  id,
  endedAt: "2026-12-30T10:00:00Z",
  startedBy,
  call: {
    callId: CALL_ID,
    video: false,
    outcome: "MISSED",
    durationSeconds: 0,
    recorded: false,
    ...callOf,
  },
  conversation: of,
});

/** A missed call of Dilan, and a long one of the user in a group. */
const PAST_CALLS = [
  pastCall("m1", DILAN, {
    id: PAIR_ID,
    type: "DIRECT",
    otherMember: DILAN,
  }),
  pastCall(
    "m2",
    ME,
    { id: GROUP_ID, type: "GROUP", name: "Team" },
    { video: true, outcome: "COMPLETED", durationSeconds: 200, recorded: true },
  ),
];

const conversation = (id: string, change: object) => ({
  id,
  myRole: "MEMBER",
  memberCount: 2,
  lastNumber: 1,
  unreadCount: 0,
  myDeliveredNumber: 1,
  myReadNumber: 1,
  lastActivityAt: "2026-12-30T10:00:00Z",
  createdAt: "2026-12-01T10:00:00Z",
  ...change,
});

/** A direct conversation, a group and a channel, and the calls that are over in the first two. */
export function withConversations(settings: object = {}): void {
  const group = conversation(GROUP_ID, { type: "GROUP", name: "Team" });
  server.use(
    http.get("*/v1/organization-settings", () =>
      HttpResponse.json({ ...SETTINGS, ...settings }),
    ),
    http.get("*/v1/relay-credentials", () =>
      HttpResponse.json({
        iceServers: [{ urls: ["turn:relay.test"], username: "u" }],
        expiresAt: "2027-01-01T00:00:00Z",
      }),
    ),
    http.get("*/v1/conversations", () =>
      HttpResponse.json({
        changesCursor: "x",
        items: [
          conversation(PAIR_ID, { type: "DIRECT", otherMember: DILAN }),
          group,
          conversation("d4", { type: "CHANNEL", name: "News" }),
        ],
      }),
    ),
    http.get(`*/v1/conversations/${GROUP_ID}`, () => HttpResponse.json(group)),
    http.get("*/v1/past-calls", ({ request }) => {
      const onlyMissed =
        new URL(request.url).searchParams.get("missed") === "true";
      return HttpResponse.json({
        items: onlyMissed ? PAST_CALLS.slice(0, 1) : PAST_CALLS,
      });
    }),
  );
}

/**
 * The name of an element without the invisible marks that keep a person's name in its own direction.
 */
export function named(expected: string): (name: string) => boolean {
  return (name) => name.replaceAll(/[\u2068\u2069]/g, "").trim() === expected;
}
