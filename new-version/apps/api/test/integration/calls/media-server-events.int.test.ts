import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { CallWatch } from "@/contexts/calls/features/calls/application/call-watch.service.js";
import { CallRepository } from "@/contexts/calls/features/calls/application/ports/call.repository.js";
import type { TestApp } from "../../support/app.js";
import { CallWorld } from "../../support/calls/call-world.js";
import { MediaCalls } from "../../support/calls/media-calls.js";
import { asOwner } from "../../support/databases.js";
import { logged } from "../../support/logged.js";
import type { Member } from "../../support/people.js";

const world = new CallWorld();
let test: TestApp;
let calls: MediaCalls;

beforeAll(async () => {
  test = await world.start();
  calls = new MediaCalls(world, test);
});
afterAll(async () => test.app.close());

/** A group call with two in it, who are connected. */
async function connected() {
  const { members, conversationId } = await calls.group(3);
  const [ana, ben, cem] = members as [Member, Member, Member];
  const place = await calls.start(ana, conversationId);
  await calls.join(ben, place);
  for (const { id } of [ana, ben])
    // oxlint-disable-next-line no-await-in-loop -- as they come
    await calls.tellOf(place, "participant_joined", {
      identity: id,
      sid: `PA_${id}`,
    });
  return { ana, ben, cem, place, path: `/v1/calls/${place.callId}` };
}

const peopleIn = async ({ get }: Member, path: string) => {
  const { body } = (await get(path).expect(200)) as { body: unknown };
  return (body as { participants: { userId: string }[] }).participants.map(
    ({ userId }) => userId,
  );
};

describe("the signature of an event", () => {
  it("covers the body, and is made with our key", async () => {
    const body = JSON.stringify({ id: "EV_1", event: "room_finished" });
    const wrong = await calls.sendSigned(body, `${body} `);
    expect(wrong.status).toBe(401);
    expect(wrong.body).toMatchObject({
      code: "MEDIA_SERVER_SIGNATURE_INVALID",
    });
    const stranger = await calls.sendSigned(
      body,
      body,
      "another-secret-with-enough-characters",
    );
    expect(stranger.status).toBe(401);
    expect((await calls.sendSigned(body, body)).status).toBe(204);
  });

  it("is missing in what a stranger sends", async () => {
    await test.stranger().post("/v1/media-server-events", {}).expect(401);
  });

  it("doesn't help a body above 1 MiB, or one that is no event", async () => {
    const large = JSON.stringify({
      id: "EV_2",
      event: "x".repeat(1024 * 1024),
    });
    const answer = await calls.sendSigned(large, large);
    expect(answer.status).toBe(413);
    expect(answer.body).toMatchObject({ code: "REQUEST_TOO_LARGE" });
    expect((await calls.sendSigned("no-json", "no-json")).status).toBe(400);
  });
});

describe("an event of a room", () => {
  it("that isn't ours changes nothing, and one of another organization is refused", async () => {
    const { ana, ben, place, path } = await connected();
    const left = {
      event: "participant_left",
      participant: { identity: ben.id, sid: `PA_${ben.id}` },
    };
    expect(
      (await calls.send({ ...left, room: { name: "lobby" } })).status,
    ).toBe(204);
    const unknown = { ...place, callId: randomUUID() };
    expect((await calls.tell(unknown, left)).status).toBe(204);
    const foreign = await calls.tell(
      { ...place, organizationId: randomUUID() },
      left,
    );
    expect(foreign.status).toBe(403);
    expect(foreign.body).toMatchObject({ code: "MEDIA_SERVER_EVENT_MISMATCH" });
    expect(await peopleIn(ana, path)).toEqual([ana.id, ben.id]);
  });

  it("counts once", async () => {
    const { ana, place, path } = await connected();
    const screen = {
      id: `EV_${randomUUID()}`,
      participant: { identity: ana.id, sid: `PA_${ana.id}` },
      track: { sid: "TR_1", source: "SCREEN_SHARE" },
    };
    await calls.tell(place, { ...screen, event: "track_published" });
    await world
      .phoneOf(ana)
      .send("SCREEN_SHARING_SEND", { callId: place.callId, active: false });
    await calls.tell(place, { ...screen, event: "track_published" });
    const { body } = (await ana.get(path).expect(200)) as { body: unknown };
    expect(body).not.toHaveProperty("screenSharedByUserId");
  });

  it("counts when it comes again after it failed", async () => {
    const { ana, ben, place, path } = await connected();
    const left = {
      id: `EV_${randomUUID()}`,
      event: "participant_left",
      participant: { identity: ben.id, sid: `PA_${ben.id}` },
    };
    const save = vi
      .spyOn(test.app.get(CallRepository), "save")
      .mockRejectedValueOnce(new Error("the database is away"));

    expect((await calls.tell(place, left)).status).toBe(500);
    save.mockRestore();
    expect(await peopleIn(ana, path)).toEqual([ana.id, ben.id]);

    expect((await calls.tell(place, left)).status).toBe(204);
    expect(await peopleIn(ana, path)).toEqual([ana.id]);
  });

  it("about the recorder is about no person: it isn't in the call, and isn't sent out", async () => {
    const { ana, ben, place, path } = await connected();
    world.rooms.takenOut.length = 0;
    const participant = { identity: "EG_1", sid: "PA_EG_1", kind: "EGRESS" };

    for (const event of ["participant_joined", "participant_left"]) {
      // oxlint-disable-next-line no-await-in-loop -- as they come
      const { status } = await calls.tell(place, { event, participant });
      expect(status).toBe(204);
    }

    expect(await peopleIn(ana, path)).toEqual([ana.id, ben.id]);
    expect(world.rooms.takenOut).toEqual([]);
  });

  it("takes somebody out of the call who lost the connection, and ends it with the last one", async () => {
    const { ana, ben, cem, place, path } = await connected();
    await calls.tellOf(place, "participant_left", {
      identity: ben.id,
      sid: `PA_${ben.id}`,
    });
    expect(await peopleIn(ana, path)).toEqual([ana.id]);
    await calls.tellOf(place, "participant_left", {
      identity: ana.id,
      sid: `PA_${ana.id}`,
      disconnectReason: "CLIENT_INITIATED",
    });
    await ana.get(path).expect(404);
    expect(world.clients.last(cem.id, "CALL_ENDED")).toMatchObject({
      reason: "ENDED",
    });
  });

  it("about an older connection doesn't touch the newer one", async () => {
    const { ana, ben, place, path } = await connected();
    await calls.join(ben, place);
    await calls.tellOf(place, "participant_joined", {
      identity: ben.id,
      sid: "PA_new",
    });
    await calls.tellOf(place, "participant_left", {
      identity: ben.id,
      sid: `PA_${ben.id}`,
    });
    expect(await peopleIn(ana, path)).toContain(ben.id);
  });

  it("shows who has no place there: a token is good for 10 minutes, and they were removed", async () => {
    const { ana, ben, place, path } = await connected();
    await ana.delete(`${path}/participants/${ben.id}`).expect(204);
    await expect.poll(() => world.rooms.takenOut).toContain(ben.id);
    world.rooms.takenOut.length = 0;
    await calls.tellOf(place, "participant_joined", {
      identity: ben.id,
      sid: "PA_back",
    });
    expect(world.rooms.takenOut).toEqual([ben.id]);
    expect(await peopleIn(ana, path)).toEqual([ana.id]);
  });
});

describe("a call whose events got lost", () => {
  const long = async (place: { organizationId: string; callId: string }) =>
    asOwner(
      place.organizationId,
      "update calls.call_participants set joined_at = now() - interval '5 minutes' where call_id = $1",
      [place.callId],
    );

  it("loses who isn't connected any more, and sends out who has no place", async () => {
    const { ana, ben, cem, place, path } = await connected();
    await long(place);
    world.rooms.enter(place, ana.id, `PA_${ana.id}`);
    world.rooms.enter(place, cem.id);
    world.rooms.takenOut.length = 0;
    await test.app.get(CallWatch).look(place);
    expect(await peopleIn(ana, path)).toEqual([ana.id]);
    expect(world.rooms.takenOut).toContain(cem.id);
    expect(ben.id).not.toBe(ana.id);
  });

  it("is over when nobody is there, and goes on while the media server doesn't answer", async () => {
    const { ana, place, path } = await connected();
    await long(place);
    world.rooms.answers = false;
    await test.app.get(CallWatch).look(place);
    await ana.get(path).expect(200);
    world.rooms.answers = true;
    await test.app.get(CallWatch).look(place);
    await ana.get(path).expect(404);
  });

  it("never goes on for longer than 4 hours, whatever else failed", async () => {
    const { ana, place, path } = await connected();
    await asOwner(
      place.organizationId,
      "update calls.calls set started_at = now() - interval '241 minutes' where id = $1",
      [place.callId],
    );
    world.rooms.answers = false;
    await test.app.get(CallWatch).sweep();
    world.rooms.answers = true;
    await ana.get(path).expect(404);
  });

  it("is looked at by one row of jobs, also when a job comes twice", async () => {
    const { place } = await connected();
    const watch = test.app.get(CallWatch);
    await Promise.all([watch.round(place, 0), watch.round(place, 0)]);
    const jobs = await asOwner(
      place.organizationId,
      "select id from outbox where subject = $1 and type = 'api.watch-call'",
      [place.callId],
    );
    expect(jobs).toHaveLength(2);
  });
});

it("writes no room, token or person's connection into the log", async () => {
  const lines = await logged(async () => {
    const { ana, place, path } = await connected();
    await calls.tell(
      { ...place, organizationId: randomUUID() },
      { event: "room_finished" },
    );
    await ana.post(`${path}/end`).expect(204);
  });
  expect(lines).not.toMatch(/token-of|PA_|[0-9a-f]{12}\.[0-9a-f]{8}-/);
});
