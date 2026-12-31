// The media server of the tests, speaking to the old API.
import { setTimeout as sleep } from "node:timers/promises";
import { eventBody, postEvent } from "../livekit.ts";
import type { Media, MediaServer } from "../world.ts";
import { recordingPlace, store } from "./backstage.ts";
import { refusal } from "./refusals.ts";
import { APIS, setting } from "./settings.config.ts";

async function post(
  body: string,
  secret = setting("LIVEKIT_API_SECRET"),
): Promise<"taken" | "already-known"> {
  const url = `${APIS.at(-1) ?? ""}/api/calls/livekit/webhook`;
  const answer = await postEvent(url, body, setting("LIVEKIT_API_KEY"), secret);
  const result = (await answer.json()) as {
    duplicate?: boolean;
    code?: string;
  };
  if (!answer.ok) throw refusal(answer.status, result);
  return result.duplicate === true ? "already-known" : "taken";
}

function event(
  what: Parameters<MediaServer["says"]>[1],
): Record<string, unknown> {
  if ("joined" in what)
    return {
      event: "participant_joined",
      participant: { identity: what.joined },
    };
  if ("left" in what)
    return { event: "participant_left", participant: { identity: what.left } };
  if ("closed" in what) return { event: "room_finished" };
  const source = "startedMicrophone" in what ? "MICROPHONE" : "SCREEN_SHARE";
  const identity =
    "startedScreen" in what
      ? what.startedScreen
      : "stoppedScreen" in what
        ? what.stoppedScreen
        : what.startedMicrophone;
  const name =
    "stoppedScreen" in what ? "track_unpublished" : "track_published";
  return {
    event: name,
    participant: { identity },
    track: { sid: `TR_${source}_${identity}`, source },
  };
}

/** The media server and the recorder, played by the tests. */
export const mediaServer: MediaServer = {
  says: async (call: Media, what, how = {}) => {
    const room =
      how.otherOrganization === undefined
        ? call.room
        : call.room.replace(/^org_[^_]+/, `org_${how.otherOrganization}`);
    const body = eventBody({ ...event(what), room: { name: room } });
    const secret =
      how.badSignature === true
        ? "not-the-secret-not-the-secret-123456"
        : undefined;
    const first = await post(body, secret);
    return how.twice === true ? post(body, secret) : first;
  },
  recorded: async (call, video) => {
    const [, callId = ""] = /_call_(.+)$/.exec(call.room) ?? [];
    const key = await recordingPlace(callId);
    await store(key, video.content);
    const file = {
      filename: key,
      size: String(video.content.length),
      duration: String(video.seconds * 1_000_000_000),
    };
    const egressInfo = {
      egressId: `EG_${callId.slice(0, 8)}`,
      roomName: call.room,
      status: "EGRESS_COMPLETE",
      fileResults: [file],
    };
    await post(eventBody({ event: "egress_ended", egressInfo }));
    await sleep(100);
  },
};
