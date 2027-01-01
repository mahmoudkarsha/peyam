import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { LiveKitMediaRooms } from "@/contexts/calls/features/media-server/adapters/driven/livekit/livekit-media-rooms.js";
import { LiveKitRecorder } from "@/contexts/calls/features/media-server/adapters/driven/livekit/livekit-recorder.js";
import { liveKitServer } from "../../support/calls/call-world.js";

/** A stand-in for LiveKit that notes what it is asked, and answers what a test says. */
const asked: {
  readonly path: string;
  readonly body: Record<string, unknown>;
}[] = [];
let answers: Readonly<Record<string, { status?: number; body: object }>> = {};
let server: Server;
let rooms: LiveKitMediaRooms;
let recorder: LiveKitRecorder;

const PLACE = {
  organizationId: "0192f4a1-0000-7000-8000-000000000001",
  callId: "0192f4a1-0000-7000-8000-000000000002",
};
const ROOM = `${PLACE.organizationId}.${PLACE.callId}`;
const USER = "0192f4a1-0000-7000-8000-000000000003";
const KEY = "recordings/0192f4a1-0000-7000-8000-000000000004.mp4";

beforeAll(async () => {
  server = createServer((request, response) => {
    let text = "";
    request.on("data", (part: Buffer) => (text += part.toString()));
    request.on("end", () => {
      const path = (request.url ?? "").split("/").at(-1) ?? "";
      asked.push({ path, body: JSON.parse(text) as Record<string, unknown> });
      const { status = 200, body } = answers[path] ?? { body: {} };
      response.writeHead(status, { "Content-Type": "application/json" });
      response.end(JSON.stringify(body));
    });
  });
  await new Promise<void>((resolve) => {
    server.listen(0, "127.0.0.1", resolve);
  });
  const { port } = server.address() as AddressInfo;
  const account = liveKitServer({
    LIVEKIT_URL: `http://127.0.0.1:${String(port)}`,
  });
  rooms = new LiveKitMediaRooms(account);
  recorder = new LiveKitRecorder(account);
});
beforeEach(() => {
  asked.length = 0;
  answers = {};
});
afterAll(() => {
  server.close();
});

const claimsOf = (token: string) =>
  JSON.parse(
    Buffer.from(token.split(".")[1] ?? "", "base64url").toString(),
  ) as {
    exp: number;
    nbf: number;
    sub: string;
    video: object;
  };

describe("a token", () => {
  it("is for one person, one room and 10 minutes, with nothing more than they may", async () => {
    const access = await rooms.accessOf(PLACE, USER, ["MICROPHONE", "SCREEN"]);
    const { exp, nbf, sub, video } = claimsOf(access.token);
    expect(access.url).toBe("wss://media.test");
    expect(sub).toBe(USER);
    expect(exp - nbf).toBe(600);
    expect(video).toEqual({
      roomJoin: true,
      room: ROOM,
      canSubscribe: true,
      canPublish: true,
      canPublishSources: ["microphone", "screen_share", "screen_share_audio"],
      canPublishData: false,
      canUpdateOwnMetadata: false,
    });
  });
});

describe("the recorder", () => {
  it("gets the place of the file, and no keys, no manifest and no address", async () => {
    answers = { StartRoomCompositeEgress: { body: { egress_id: "EG_1" } } };
    expect(await recorder.start({ place: PLACE, storageKey: KEY })).toBe(
      "EG_1",
    );
    expect(asked).toHaveLength(1);
    const text = JSON.stringify(asked[0]?.body);
    expect(asked[0]?.body).toMatchObject({
      roomName: ROOM,
      file: { fileType: "MP4", filepath: KEY, disableManifest: true },
    });
    expect(text).not.toMatch(/s3|secret|bucket|webhook/i);
  });

  it("isn't there when the server has none", async () => {
    const without = new LiveKitRecorder(
      liveKitServer({ RECORDING_ENABLED: false }),
    );
    expect(without.isThere).toBe(false);
    await expect(
      without.start({ place: PLACE, storageKey: KEY }),
    ).rejects.toMatchObject({
      code: "MEDIA_SERVER_UNAVAILABLE",
    });
  });

  it("has failed when it left the people alone, whatever the list says", async () => {
    const person = { identity: USER, sid: "PA_1", kind: "STANDARD" };
    const itself = { identity: "EG_1", sid: "PA_2", kind: "EGRESS" };
    const says = async (participants: object[], status: string) => {
      answers = {
        ListParticipants: { body: { participants } },
        ListEgress: { body: { items: [{ egress_id: "EG_1", status }] } },
      };
      return (await recorder.ask("EG_1", PLACE))?.state;
    };
    expect(await says([person, itself], "EGRESS_ACTIVE")).toBe("RUNNING");
    expect(await says([person], "EGRESS_ACTIVE")).toBe("FAILED");
    // It joins after it started, leaves before it is done, and an empty room is about to close.
    expect(await says([person], "EGRESS_STARTING")).toBe("STARTING");
    expect(await says([person], "EGRESS_ENDING")).toBe("RUNNING");
    expect(await says([], "EGRESS_ACTIVE")).toBe("RUNNING");
    // After the call, nobody is in the room.
    asked.length = 0;
    expect((await recorder.ask("EG_1"))?.state).toBe("RUNNING");
    expect(asked.map(({ path }) => path)).toEqual(["ListEgress"]);
  });

  it("has nothing to stop when it stopped already", async () => {
    answers = {
      StopEgress: {
        status: 412,
        body: {
          code: "failed_precondition",
          msg: "egress with status EGRESS_COMPLETE cannot be stopped",
        },
      },
    };
    await recorder.stop("EG_1");
  });
});

describe("a failure", () => {
  it("says neither room nor file, because it is logged", async () => {
    const body = { code: "internal", msg: `no egress for ${ROOM} and ${KEY}` };
    answers = { StartRoomCompositeEgress: { status: 500, body } };
    const error: unknown = await recorder
      .start({ place: PLACE, storageKey: KEY })
      .catch((caught: unknown) => caught);
    const said = `${String(error)} ${String((error as Error).cause)} ${(error as Error).stack ?? ""}`;
    expect(said).toContain("500 internal");
    expect(said).not.toContain(ROOM);
    expect(said).not.toContain(KEY);
  });

  it("isn't one when what we want away isn't there", async () => {
    const missing = { status: 404, body: { code: "not_found", msg: "no" } };
    answers = { DeleteRoom: missing, GetParticipant: missing };
    await rooms.close(PLACE);
    await rooms.takeOut(PLACE, USER);
    expect(asked.map(({ path }) => path)).not.toContain("RemoveParticipant");
  });
});

describe("muting", () => {
  const sends = (...tracks: readonly object[]) => ({
    body: { identity: USER, sid: "PA_1", tracks },
  });
  const MICROPHONE = { sid: "TR_mic", source: "MICROPHONE" };
  const SCREEN = { sid: "TR_screen", source: "SCREEN_SHARE" };
  const SOUND = { sid: "TR_sound", source: "SCREEN_SHARE_AUDIO" };
  const done = { body: { track: {} } };
  const missing = { status: 404, body: { code: "not_found", msg: "no" } };
  const mutedTracks = () =>
    asked
      .filter(({ path }) => path === "MutePublishedTrack")
      .map(({ body }) => body["trackSid"]);

  it("switches off only what was asked for", async () => {
    answers = {
      GetParticipant: sends(MICROPHONE, SCREEN, SOUND),
      MutePublishedTrack: done,
    };
    expect(await rooms.mute(PLACE, USER, "SCREEN")).toBe("MUTED");
    expect(mutedTracks()).toEqual(["TR_screen", "TR_sound"]);
  });

  it("says when somebody isn't there", async () => {
    answers = { GetParticipant: missing };
    expect(await rooms.mute(PLACE, USER, "CAMERA")).toBe("NOT_THERE");
    expect(mutedTracks()).toEqual([]);
  });

  it("leaves alone what is off already, or was never on", async () => {
    answers = {
      GetParticipant: sends({ ...MICROPHONE, muted: true }, SCREEN),
      MutePublishedTrack: done,
    };
    expect(await rooms.mute(PLACE, USER, "MICROPHONE")).toBe("WAS_OFF");
    expect(await rooms.mute(PLACE, USER, "CAMERA")).toBe("WAS_OFF");
    expect(mutedTracks()).toEqual([]);
  });

  it("doesn't claim a track that ended in the meantime, or a failure", async () => {
    answers = {
      GetParticipant: sends(MICROPHONE),
      MutePublishedTrack: missing,
    };
    expect(await rooms.mute(PLACE, USER, "MICROPHONE")).toBe("WAS_OFF");
    answers = {
      GetParticipant: sends(MICROPHONE),
      MutePublishedTrack: { status: 500, body: { code: "internal", msg: "" } },
    };
    await expect(rooms.mute(PLACE, USER, "MICROPHONE")).rejects.toMatchObject({
      code: "MEDIA_SERVER_UNAVAILABLE",
    });
  });
});

it("doesn't count the recorder as a person", async () => {
  answers = {
    ListRooms: { body: { rooms: [{ name: ROOM }] } },
    ListParticipants: {
      body: {
        participants: [
          { identity: USER, sid: "PA_1", kind: "STANDARD" },
          { identity: "EG_1", sid: "PA_2", kind: "EGRESS" },
        ],
      },
    },
  };
  expect(await rooms.peopleIn(PLACE)).toEqual([
    { userId: USER, connection: "PA_1" },
  ]);
  answers = { ListRooms: { body: { rooms: [] } } };
  expect(await rooms.peopleIn(PLACE)).toBeUndefined();
});
