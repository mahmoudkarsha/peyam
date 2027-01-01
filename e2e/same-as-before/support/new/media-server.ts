// The media server of the tests and its recorder, speaking to the new API.
import { eventBody, postEvent } from "../livekit.ts";
import type { Media, MediaServer } from "../world.ts";
import { recordingPlace, store } from "./backstage.ts";
import { recordedRooms } from "./calls.ts";
import { refusal } from "./refusals.ts";
import { APIS, setting } from "./settings.config.ts";

async function post(
  event: Record<string, unknown>,
  { badSignature = false, twice = false } = {},
): Promise<"taken"> {
  const url = `${APIS.at(-1) ?? ""}/v1/media-server-events`;
  const secret = badSignature
    ? "not-the-secret-not-the-secret-123456"
    : setting("LIVEKIT_API_SECRET");
  const body = eventBody(event);
  for (let times = twice ? 2 : 1; times > 0; times--) {
    const answer = await postEvent(
      url,
      body,
      setting("LIVEKIT_API_KEY"),
      secret,
    );
    if (!answer.ok) throw refusal(answer.status, await answer.json());
  }
  // The new version answers the same to an event that it knows already.
  return "taken";
}

/** The connection of somebody in a room. LiveKit gives each connection an ID, and names it again when it ends. */
const connections = new Map<string, number>();

/** Somebody in a room, as LiveKit describes them. Its own recorder is in the room too, and is marked as one. */
function participant(room: string, identity: string, isNew = false) {
  const who = `${room}/${identity}`;
  const count = (connections.get(who) ?? 0) + (isNew ? 1 : 0);
  connections.set(who, count);
  return {
    sid: `PA_${identity}_${String(count)}`,
    identity,
    kind: identity.startsWith("EG_") ? "EGRESS" : "STANDARD",
  };
}

function event(
  room: string,
  what: Parameters<MediaServer["says"]>[1],
): Record<string, unknown> {
  if ("joined" in what)
    return {
      event: "participant_joined",
      participant: participant(room, what.joined, true),
    };
  if ("left" in what)
    return {
      event: "participant_left",
      // They went by themselves. A lost connection has another reason, and the new version waits for them then.
      participant: {
        ...participant(room, what.left),
        disconnectReason: "CLIENT_INITIATED",
      },
    };
  if ("closed" in what) return { event: "room_finished" };
  return trackEvent(room, what);
}

function trackEvent(
  room: string,
  what:
    | { startedScreen: string }
    | { stoppedScreen: string }
    | { startedMicrophone: string },
) {
  const source = "startedMicrophone" in what ? "MICROPHONE" : "SCREEN_SHARE";
  const [identity = ""] = Object.values<string>(what);
  return {
    event: "stoppedScreen" in what ? "track_unpublished" : "track_published",
    participant: participant(room, identity),
    track: { sid: `TR_${source}_${identity}`, source },
  };
}

const callOf = (room: string): string => room.split(".").at(-1) ?? "";

/** What the recorder says of itself. `new-stack/recorder.ts` gave it this ID. */
const egress = (room: string, status: string, file?: object) => ({
  egressId: `EG_${callOf(room)}`,
  roomName: room,
  status,
  ...(file === undefined ? {} : { fileResults: [file] }),
});

/**
 * When the first person is there, the recorder begins. It can record calls with video, and fails at all others: one
 * test is about a recorder that fails, it calls without video, and all tests that want a recording call with it.
 */
async function begin(room: string): Promise<void> {
  const recorded = recordedRooms.get(room);
  if (recorded === undefined) return;
  recordedRooms.delete(room);
  await post(
    recorded.video
      ? { event: "egress_updated", egressInfo: egress(room, "EGRESS_ACTIVE") }
      : { event: "egress_ended", egressInfo: egress(room, "EGRESS_FAILED") },
  );
}

/** The media server and the recorder, played by the tests. */
export const mediaServer: MediaServer = {
  says: async (call: Media, what, how = {}) => {
    const name =
      how.otherOrganization === undefined
        ? call.room
        : `${how.otherOrganization}.${callOf(call.room)}`;
    const said = await post({ ...event(call.room, what), room: { name } }, how);
    if ("joined" in what) await begin(call.room);
    return said;
  },
  recorded: async ({ room }, video) => {
    const key = await recordingPlace(callOf(room));
    await store(key, video.content);
    const file = {
      filename: key,
      size: String(video.content.length),
      duration: String(video.seconds * 1_000_000_000),
    };
    await post({
      event: "egress_ended",
      egressInfo: egress(room, "EGRESS_COMPLETE", file),
    });
  },
};
