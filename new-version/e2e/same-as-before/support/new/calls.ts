// Calls and recordings of the new version, without the live connection.
import { claimsOf } from "../livekit.ts";
import { Refused } from "../world.ts";
import type * as W from "../world.ts";
import { fetched } from "./files.ts";
import type { Session } from "./http.ts";
import { idOf } from "./refusals.ts";
import * as shape from "./shapes.ts";

/** The way into a call. */
export interface NewConnection {
  callId: string;
  conversationId: string;
  route: "DIRECT" | "MEDIA_SERVER";
  video: boolean;
  recorded: boolean;
  mediaServer?: { url: string; token: string };
}

/** A call. */
export interface NewCall {
  id: string;
  conversationId: string;
  route: "DIRECT" | "MEDIA_SERVER";
  video: boolean;
  recorded: boolean;
  startedBy: shape.NewPerson;
  participants: shape.NewPerson[];
  screenSharedByUserId?: string;
  offer?: string;
  startedAt: string;
}

/** The IDs of people, in an order that means nothing. */
export const idsOf = (people: shape.NewPerson[]): string[] =>
  people.map(({ userId }) => userId).toSorted();

/** The rooms of recorded calls, and whether each has video: the stand-in of the recorder asks (`media-server.ts`). */
export const recordedRooms = new Map<string, { video: boolean }>();

/** Renames the way into a call. */
export function joined(from: NewConnection): W.Joined {
  const { video, recorded, mediaServer } = from;
  const way = mediaServer === undefined ? null : media(mediaServer);
  if (recorded && way !== null) recordedRooms.set(way.room, { video });
  return {
    call: from.callId,
    conversation: from.conversationId,
    way: shape.way(from.route),
    video,
    recorded,
    media: way,
  };
}

function media({ url, token }: { url: string; token: string }): W.Media {
  const { sub, video } = claimsOf(token);
  return {
    url,
    token,
    room: video.room,
    who: sub,
    mayJoin: video.roomJoin,
    maySend: video.canPublishSources ?? [],
  };
}

/** What one does with calls without a live connection. */
export const callsOf = (session: Session) => ({
  ...aboutCalls(session),
  ...inCalls(session),
});

function aboutCalls(session: Session) {
  return {
    network: async () => {
      type Said = {
        iceServers: {
          urls: string[];
          username?: string;
          credential?: string;
        }[];
      };
      const said = await session.call<Said>("GET", "/v1/relay-credentials");
      const servers = said.iceServers.map(({ urls, username, credential }) => ({
        urls,
        ...(username === undefined ? {} : { username }),
        ...(credential === undefined ? {} : { password: credential }),
      }));
      // It says until when (`expiresAt`), not how long.
      return { servers, validSeconds: shape.notSaid };
    },
    ringingCall: async () => {
      const [found] = await session.all<NewCall>("/v1/calls?myState=RINGING");
      return found === undefined ? null : ringing(found);
    },
    runningCalls: async () =>
      (await session.all<NewCall>("/v1/calls")).map((call) => ({
        call: call.id,
        conversation: call.conversationId,
        startedBy: call.startedBy.userId,
        video: call.video,
        recorded: call.recorded,
        people: idsOf(call.participants),
        screenSharedBy: call.screenSharedByUserId ?? null,
        startedAt: call.startedAt,
      })),
  };
}

/** A call that rings. One through the media server has no offer. */
export const ringing = (call: NewCall): W.RingingCall => ({
  call: call.id,
  conversation: call.conversationId,
  from: call.startedBy.userId,
  video: call.video,
  offer: call.offer ?? "",
});

const SOURCES = {
  microphone: "MICROPHONE",
  camera: "CAMERA",
  screen: "SCREEN",
} as const;

function inCalls(session: Session) {
  const at = (call: string) => `/v1/calls/${idOf(call)}`;
  return {
    joinCall: async (call: string) =>
      joined(await session.call<NewConnection>("POST", `${at(call)}/join`)),
    muteInCall: async (
      call: string,
      person: string,
      what: keyof typeof SOURCES,
    ) => {
      await session.call("POST", `${at(call)}/mute`, {
        userId: idOf(person),
        source: SOURCES[what],
      });
    },
    removeFromCall: async (call: string, person: string) => {
      await session.call("DELETE", `${at(call)}/participants/${idOf(person)}`);
    },
    endCallForAll: async (call: string) => {
      await session.call("POST", `${at(call)}/end`);
    },
  };
}

interface NewRecording {
  id: string;
  callId: string;
  conversationId: string;
  conversationType: shape.NewConversation["type"];
  conversationName?: string;
  video: boolean;
  startedBy: shape.NewPerson;
  participants: shape.NewPerson[];
  status: "RECORDING" | "READY" | "FAILED";
  startedAt: string;
  endedAt?: string;
  durationSeconds?: number;
  contentType?: string;
  sizeBytes?: number;
}

const STATUS = {
  RECORDING: "active",
  READY: "ready",
  FAILED: "failed",
} as const;

const recording = (from: NewRecording): W.Recording => ({
  call: from.callId,
  conversation: from.conversationId,
  conversationKind: shape.lower(from.conversationType),
  conversationName: from.conversationName ?? null,
  way: shape.notSaid,
  video: from.video,
  startedBy: from.startedBy.userId,
  people: idsOf(from.participants),
  startedAt: from.startedAt,
  endedAt: from.endedAt ?? null,
  seconds: from.durationSeconds ?? shape.notSaid,
  status: STATUS[from.status],
  size: from.sizeBytes ?? null,
  type: from.contentType ?? null,
});

/** The codes of the API say FORBIDDEN where the old one said OWNER_ONLY. */
const OWNERS = { FORBIDDEN: "owner-only" } as const;
const AT = "/v1/recordings";

/**
 * What one does with recordings. Each has an ID of its own, and the tests speak of them by their call.
 *
 * @param ids - The recording of each call, of everybody in the test: somebody may try the one of somebody else.
 */
export function recordingsOf(session: Session, ids: Map<string, string>) {
  const list = async (query: Record<string, string>) => {
    const page = await session.call<{
      items: NewRecording[];
      nextCursor?: string;
    }>(
      "GET",
      `${AT}?${new URLSearchParams(query).toString()}`,
      undefined,
      OWNERS,
    );
    for (const { callId, id } of page.items) ids.set(callId, id);
    return page;
  };
  const find = async (call: string) => {
    if (!ids.has(call)) await list({ limit: "100" });
    const id = ids.get(call);
    if (id === undefined)
      throw new Refused("not-found", "200 no recording of this call");
    return id;
  };
  return {
    ...findingOf(list),
    ...playingOf(session, find),
    ...logOf(session, ids),
  };
}

function findingOf(
  list: (query: Record<string, string>) => Promise<{
    items: NewRecording[];
    nextCursor?: string;
  }>,
) {
  return {
    recordings: async (
      filter: {
        conversation?: string;
        person?: string;
        before?: string;
        limit?: number;
      } = {},
    ) => {
      const names = {
        conversation: "conversationId",
        person: "userId",
        // What `more` said: here it is a cursor.
        before: "cursor",
        limit: "limit",
      } as const;
      const said = await list(
        Object.fromEntries(
          Object.entries(filter).map(([name, value]) => [
            names[name as keyof typeof names],
            String(value),
          ]),
        ),
      );
      return {
        items: said.items.map(recording),
        more: said.nextCursor ?? null,
      };
    },
  };
}

function playingOf(session: Session, find: (call: string) => Promise<string>) {
  return {
    play: async (
      call: string,
      { range, save }: { range?: [number, number]; save?: boolean } = {},
    ): Promise<W.Download> => {
      const { url } = await session.call<{ url: string }>(
        "POST",
        `${AT}/${await find(call)}/links`,
        { use: save === true ? "DOWNLOAD" : "PLAY" },
        OWNERS,
      );
      return fetched(url, range);
    },
    deleteRecording: async (call: string) => {
      const path = `${AT}/${await find(call)}`;
      await session.call("DELETE", path, undefined, OWNERS);
    },
  };
}

function logOf(session: Session, ids: Map<string, string>) {
  return {
    recordingLog: async (call?: string): Promise<W.RecordingAccess[]> => {
      type Access = {
        recordingId: string;
        person: shape.NewPerson;
        action: Uppercase<W.RecordingAccess["did"]>;
        createdAt: string;
      };
      const query =
        call === undefined ? "" : `?recordingId=${ids.get(call) ?? idOf(call)}`;
      const said = await session.all<Access>(
        `/v1/recording-accesses${query}`,
        OWNERS,
      );
      return said.map(({ recordingId, person, action, createdAt }) => ({
        call:
          [...ids].find(([, id]) => id === recordingId)?.[0] ?? shape.notSaid,
        by: person.userId,
        byName: person.name,
        as: shape.notSaid,
        did: shape.lower(action),
        at: createdAt,
      }));
    },
  };
}
