// Calls and recordings of the old version, without the live connection.
import { claimsOf } from "../livekit.ts";
import type * as W from "../world.ts";
import type { Joiner } from "./device.ts";
import type { Session } from "./http.ts";
import { refusal } from "./refusals.ts";
import * as shape from "./shapes.ts";

/** Renames the way into a call. */
export const joined: Joiner = (old) => ({
  call: old.callId,
  conversation: old.conversationId,
  way: shape.way(old.mode),
  video: old.video,
  recorded: old.recorded,
  media: old.sfu === null ? null : media(old.sfu),
});

function media(sfu: { url: string; token: string }): W.Media {
  const { sub, video } = claimsOf(sfu.token);
  return {
    url: sfu.url,
    token: sfu.token,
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
      type Old = {
        iceServers: {
          urls: string | string[];
          username?: string;
          credential?: string;
        }[];
        ttlSeconds: number;
      };
      const old = await session.call<Old>("GET", "/api/calls/turn-credentials");
      const servers = old.iceServers.map(({ urls, username, credential }) => ({
        urls: [urls].flat(),
        ...(username === undefined ? {} : { username }),
        ...(credential === undefined ? {} : { password: credential }),
      }));
      return { servers, validSeconds: old.ttlSeconds };
    },
    ringingCall: async () => {
      type Old = {
        callId?: string;
        conversationId: string;
        fromUserId: string;
        video: boolean;
        sdp: string;
      };
      const old = await session.call<Old>("GET", "/api/calls/pending");
      if (old.callId === undefined) return null;
      const {
        callId: call,
        conversationId: conversation,
        fromUserId: from,
        video,
        sdp: offer,
      } = old;
      return { call, conversation, from, video, offer };
    },
  };
}

function inCalls(session: Session) {
  const post = (path: string, body: unknown = {}) =>
    session.call<never>("POST", `/api/calls/${path}`, body);
  return {
    runningCalls: async () => {
      type Old = Omit<
        W.RunningCall,
        "call" | "conversation" | "people" | "screenSharedBy"
      > & {
        callId: string;
        conversationId: string;
        participantIds: string[];
        screenSharerId: string | null;
      };
      const old = await session.call<Old[]>("GET", "/api/calls/active");
      return old.map(
        ({
          callId,
          conversationId,
          participantIds,
          screenSharerId,
          ...rest
        }) => ({
          ...rest,
          call: callId,
          conversation: conversationId,
          people: participantIds.toSorted(),
          screenSharedBy: screenSharerId,
        }),
      );
    },
    joinCall: async (call: string) => joined(await post(`${call}/join`)),
    muteInCall: async (
      call: string,
      userId: string,
      what: "microphone" | "camera" | "screen",
    ) => {
      await post(`${call}/mute`, {
        userId,
        kind: { microphone: "audio", camera: "video", screen: "screen" }[what],
      });
    },
    removeFromCall: async (call: string, userId: string) => {
      await post(`${call}/remove`, { userId });
    },
    endCallForAll: async (call: string) => {
      await post(`${call}/end-all`);
    },
  };
}

interface OldRecording {
  callId: string;
  conversationId: string;
  conversationType: "direct" | "group" | "channel";
  conversationName: string | null;
  mode: string;
  video: boolean;
  startedBy: string;
  participantIds: string[];
  startedAt: string;
  endedAt: string | null;
  durationSec: number;
  status: W.Recording["status"];
  size: number | null;
  mime: string | null;
}

function recording(old: OldRecording): W.Recording {
  const {
    callId,
    conversationId,
    conversationType,
    mode,
    participantIds,
    durationSec,
    mime,
    ...rest
  } = old;
  return {
    ...rest,
    call: callId,
    conversation: conversationId,
    conversationKind: conversationType,
    way: shape.way(mode),
    people: participantIds.toSorted(),
    seconds: durationSec,
    type: mime,
  };
}

/** What one does with recordings. */
export const recordingsOf = (session: Session) => ({
  ...findingOf(session),
  ...playingOf(session),
  ...logOf(session),
});

function findingOf(session: Session) {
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
        before: "before",
        limit: "limit",
      } as const;
      const query = new URLSearchParams(
        Object.entries(filter).map(([name, value]) => [
          names[name as keyof typeof names],
          String(value),
        ]),
      );
      type Old = { items: OldRecording[]; nextBefore: string | null };
      const old = await session.call<Old>(
        "GET",
        `/api/org/recordings?${query.toString()}`,
      );
      return { items: old.items.map(recording), more: old.nextBefore };
    },
  };
}

function playingOf(session: Session) {
  return {
    play: async (
      call: string,
      how: { range?: [number, number]; save?: boolean } = {},
    ): Promise<W.Download> => {
      const { range, save } = how;
      const headers: Record<string, string> = range
        ? { range: `bytes=${String(range[0])}-${String(range[1])}` }
        : {};
      const path = `/api/org/recordings/${call}/file${save === true ? "?download=1" : ""}`;
      const answer = await session.raw("GET", path, { headers });
      if (answer.status >= 300)
        throw refusal(answer.status, JSON.parse(answer.body.toString("utf8")));
      const shown = String(answer.headers["content-disposition"]).startsWith(
        "inline",
      );
      return {
        status: answer.status === 206 ? "part" : "whole",
        type: String(answer.headers["content-type"]),
        bytes: answer.body,
        as: shown ? "shown" : "saved",
      };
    },
    deleteRecording: async (call: string) => {
      await session.call("DELETE", `/api/org/recordings/${call}`);
    },
  };
}

function logOf(session: Session) {
  return {
    recordingLog: async (call?: string) => {
      type Old = {
        callId: string;
        actorId: string;
        actorName: string;
        actorKind: string;
        action: "play";
        at: string;
      };
      const query = call === undefined ? "" : `?callId=${call}`;
      const old = await session.call<Old[]>(
        "GET",
        `/api/org/recordings/access-log${query}`,
      );
      return old.map(
        ({ callId, actorId, actorName, actorKind, action, at }) => ({
          call: callId,
          by: actorId,
          byName: actorName,
          as:
            actorKind === "owner" ? ("owner" as const) : ("operator" as const),
          did: action,
          at,
        }),
      );
    },
  };
}
