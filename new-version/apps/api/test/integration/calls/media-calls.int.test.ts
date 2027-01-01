import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { CallClock } from "@/contexts/calls/features/calls/application/call-clock.service.js";
import type { TestApp } from "../../support/app.js";
import { CallWorld } from "../../support/calls/call-world.js";
import { MediaCalls } from "../../support/calls/media-calls.js";
import type { Member } from "../../support/people.js";

const world = new CallWorld();
let test: TestApp;
let calls: MediaCalls;

beforeAll(async () => {
  test = await world.start();
  calls = new MediaCalls(world, test);
});
afterAll(async () => test.app.close());

/** A group of three where the first one called, and the second one is in it too. */
async function ongoing() {
  const { members, conversationId } = await calls.group(3);
  const [ana, ben, cem] = members as [Member, Member, Member];
  const place = await calls.start(ana, conversationId);
  await calls.join(ben, place);
  return {
    ana,
    ben,
    cem,
    place,
    conversationId,
    path: `/v1/calls/${place.callId}`,
  };
}

const reasonFor = (userId: string) =>
  world.clients.last(userId, "CALL_ENDED")?.["reason"];

describe("a group call", () => {
  it("rings at once, and gives who starts it a token for this room only", async () => {
    const { members, conversationId } = await calls.group(3);
    const [ana, ben, cem] = members as [Member, Member, Member];
    const answer = await ana
      .post("/v1/calls", { conversationId, video: true })
      .expect(201);
    const { callId } = answer.body as { callId: string };
    expect(answer.get("Location")).toBe(`/v1/calls/${callId}`);
    expect(answer.get("Cache-Control")).toBe("no-store");
    expect(answer.body).toMatchObject({
      route: "MEDIA_SERVER",
      recorded: false,
      mediaServer: {
        url: "wss://media.test",
        token: `token-of-${ana.id}-for-${ana.organizationId}.${callId}`,
      },
    });
    expect(world.clients.typesFor(ben.id)).toEqual([
      "CALL_STARTED",
      "CALL_RINGING",
    ]);
    expect(world.clients.last(cem.id, "CALL_RINGING")).toMatchObject({
      call: { id: callId, conversationName: "Kitchen", myState: "RINGING" },
    });
    expect(world.clients.typesFor(ana.id)).toEqual(["CALL_STARTED"]);
  });

  it("takes no offer, and doesn't say that somebody is busy with this very call", async () => {
    const { members, conversationId } = await calls.group(3);
    const [ana] = members as [Member, Member, Member];
    const { callId } = await calls.start(ana, conversationId);

    await expect(
      world.phoneOf(ana).send("CALL_OFFER", { callId, offer: "sdp" }),
    ).rejects.toMatchObject({ code: "CALL_NEEDS_MEDIA_SERVER" });
  });

  it("goes on when one rejects it, and stops ringing for the rest after 45 seconds", async () => {
    const { ben, cem, place, path } = await ongoing();
    await cem.post(`${path}/reject`).expect(204);
    expect(reasonFor(cem.id)).toBe("REJECTED");
    await test.app.get(CallClock).stopRinging(place);
    const { body } = (await ben.get(path).expect(200)) as { body: unknown };
    expect(body).toMatchObject({ status: "ONGOING", myState: "JOINED" });
    await calls.join(cem, place);
  });

  it("ends when the last one leaves, and only then", async () => {
    const { ana, ben, place, path } = await ongoing();
    await world.phoneOf(ana).send("CALL_HANG_UP", { callId: place.callId });
    await ben.get(path).expect(200);
    await world.phoneOf(ben).send("CALL_HANG_UP", { callId: place.callId });
    await ben.get(path).expect(404);
    expect(reasonFor(ana.id)).toBe("ENDED");
    await expect
      .poll(() => world.messages.written.get(place.callId)?.outcome)
      .toBe("COMPLETED");
    await expect
      .poll(() =>
        world.rooms.rooms.has(`${place.organizationId}.${place.callId}`),
      )
      .toBe(false);
  });

  it("doesn't ring in a large group, and for who is in another call", async () => {
    const { members, conversationId } = await calls.group(17);
    const [ana, ben] = members as [Member, Member];
    await calls.start(ana, conversationId);
    expect(world.clients.typesFor(ben.id)).toEqual(["CALL_STARTED"]);

    const first = await ongoing();
    const again = world.conversations.add("GROUP", [
      first.ben.id,
      first.cem.id,
    ]);
    await calls.start(first.cem, again);
    const rang = world.clients
      .heardBy(first.ben.id)
      .filter(({ type }) => type === "CALL_RINGING");
    expect(rang).toHaveLength(1);
  });

  it("takes as many people as the organization allows, also at the same moment", async () => {
    const { members, conversationId } = await calls.group(5);
    const [ana, ...others] = members as [Member, ...Member[]];
    world.policies.set(ana.organizationId, { maxCallParticipants: 2 });
    const place = await calls.start(ana, conversationId);
    const answers = await Promise.all(
      others.map(async ({ post }) => post(`/v1/calls/${place.callId}/join`)),
    );
    const codes = answers.map(({ status }) => status).sort((a, b) => a - b);
    expect(codes).toEqual([200, 409, 409, 409]);
    const full = answers.find(({ status }) => status === 409);
    expect(full?.body).toMatchObject({ code: "CALL_FULL" });
  });

  it("isn't there for somebody outside of the conversation", async () => {
    const { ana, path } = await ongoing();
    const colleague = await test.people.member("owner", ana);
    await colleague.get(path).expect(404);
    await colleague.post(`${path}/join`).expect(404);
    await colleague.post(`${path}/end`).expect(404);
    const { body } = (await colleague.get("/v1/calls").expect(200)) as {
      body: unknown;
    };
    expect(body).toEqual({ items: [] });
  });
});

describe("what an organization switched off", () => {
  it.each([
    [{ callsEnabled: false }, "CALL_DISABLED"],
    [{ videoEnabled: false }, "CALL_VIDEO_DISABLED"],
    [{ groupCallsEnabled: false }, "CALL_GROUP_DISABLED"],
    // The old version forgot this one.
    [
      { groupCallsEnabled: false, recordingEnabled: true },
      "CALL_GROUP_DISABLED",
    ],
  ])("refuses a call with %j", async (policy, code) => {
    const { members, conversationId } = await calls.group(2);
    const [ana] = members as [Member];
    world.policies.set(ana.organizationId, policy);
    const { body } = (await ana
      .post("/v1/calls", { conversationId, video: true })
      .expect(403)) as { body: unknown };
    expect(body).toMatchObject({ code });
  });

  it("isn't in the rights of a token either", async () => {
    const { members, conversationId } = await calls.group(2);
    const [ana] = members as [Member];
    world.policies.set(ana.organizationId, {
      videoEnabled: false,
      screenSharingEnabled: false,
    });
    await ana.post("/v1/calls", { conversationId, video: false }).expect(201);
    expect(
      world.rooms.accesses.find(({ userId }) => userId === ana.id)?.sources,
    ).toEqual(["MICROPHONE"]);
  });
});

it("refuses a channel, and a server without a media server", async () => {
  const { members, conversationId } = await calls.group(2);
  const [ana, ben] = members as [Member, Member];
  const channel = world.conversations.add("CHANNEL", [ana.id, ben.id]);
  const refused = async (id: string) =>
    (await ana.post("/v1/calls", { conversationId: id, video: false }))
      .body as {
      code: string;
    };
  expect((await refused(channel)).code).toBe("CALL_NOT_SUPPORTED");
  world.rooms.isThere = false;
  expect((await refused(conversationId)).code).toBe("MEDIA_SERVER_UNAVAILABLE");
  world.rooms.isThere = true;
  world.rooms.answers = false;
  expect((await refused(conversationId)).code).toBe("MEDIA_SERVER_UNAVAILABLE");
  world.rooms.answers = true;
  // Nothing of it stays in the way.
  await ana.post("/v1/calls", { conversationId, video: false }).expect(201);
  expect(world.clients.typesFor(ben.id)).toEqual([
    "CALL_STARTED",
    "CALL_RINGING",
  ]);
});

describe("who leads a call", () => {
  it("mutes and removes others, and ends it", async () => {
    const { ana, ben, place, path } = await ongoing();
    await ana
      .post(`${path}/mute`, { userId: ben.id, source: "CAMERA" })
      .expect(204);
    expect(world.rooms.muted).toContainEqual({
      userId: ben.id,
      source: "CAMERA",
    });
    await ana.delete(`${path}/participants/${ben.id}`).expect(204);
    expect(reasonFor(ben.id)).toBe("REMOVED");
    await expect.poll(() => world.rooms.takenOut).toContain(ben.id);
    const { body } = (await ben.post(`${path}/join`).expect(403)) as {
      body: unknown;
    };
    expect(body).toMatchObject({ code: "CALL_REMOVED" });
    const self = await ana.delete(`${path}/participants/${ana.id}`).expect(422);
    expect(self.body).toMatchObject({ code: "CALL_PARTICIPANT_IS_SELF" });
    await ana.post(`${path}/end`).expect(204);
    expect(reasonFor(ana.id)).toBe("ENDED_BY_MODERATOR");
    await expect
      .poll(() => world.messages.written.has(place.callId))
      .toBe(true);
  });

  it("is who started it, an admin of the group, or an admin of the organization, and only in the call", async () => {
    const { ana, ben, cem, place, path } = await ongoing();
    const body = { userId: ana.id, source: "MICROPHONE" };
    await ben.post(`${path}/mute`, body).expect(403);
    await ben.post(`${path}/end`).expect(403);
    const outside = await cem.post(`${path}/mute`, body).expect(409);
    expect(outside.body).toMatchObject({ code: "CALL_NOT_JOINED" });
    const boss = await test.people.member("admin", ana);
    const { conversationId } = await calls.group(1);
    expect(conversationId).toBeDefined();
    const withBoss = world.conversations.add("GROUP", [
      ben.id,
      boss.id,
      cem.id,
    ]);
    await world.phoneOf(ben).send("CALL_HANG_UP", { callId: place.callId });
    const second = await calls.start(ben, withBoss);
    await calls.join(boss, second);
    await boss.post(`/v1/calls/${second.callId}/end`).expect(204);
  });
});

describe("a shared screen", () => {
  it("is one at a time, and everybody hears of both", async () => {
    const { ana, ben, cem, place, path } = await ongoing();
    const share = async (who: Member, active: boolean) =>
      world
        .phoneOf(who)
        .send("SCREEN_SHARING_SEND", { callId: place.callId, active });
    await share(ana, true);
    await share(ben, true);
    await share(ana, false);
    const { body } = (await ana.get(path).expect(200)) as { body: unknown };
    expect(body).toMatchObject({ screenSharedByUserId: ben.id });
    const told = world.clients
      .heardBy(cem.id)
      .filter(({ type }) => type === "SCREEN_SHARING_CHANGED")
      .map(
        ({
          body: { userId, active },
        }: {
          body: { userId?: string; active?: boolean };
        }) => [userId, active],
      );
    expect(told).toEqual([
      [ana.id, true],
      [ana.id, false],
      [ben.id, true],
    ]);
    await expect
      .poll(() => world.rooms.muted)
      .toContainEqual({ userId: ana.id, source: "SCREEN" });
    await expect(share(cem, true)).rejects.toMatchObject({
      code: "CALL_NOT_JOINED",
    });
  });

  it("is refused where the organization doesn't want it", async () => {
    const { ana, place } = await ongoing();
    world.policies.set(ana.organizationId, { screenSharingEnabled: false });
    await expect(
      world
        .phoneOf(ana)
        .send("SCREEN_SHARING_SEND", { callId: place.callId, active: true }),
    ).rejects.toMatchObject({ code: "CALL_SCREEN_SHARING_DISABLED" });
  });
});
