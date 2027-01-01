import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { CallClock } from "@/contexts/calls/features/calls/application/call-clock.service.js";
import { CallWatch } from "@/contexts/calls/features/calls/application/call-watch.service.js";
import { CallRecorder } from "@/contexts/calls/features/recordings/index.js";
import type { TestApp } from "../../support/app.js";
import { CallWorld } from "../../support/calls/call-world.js";
import { RecordedCalls } from "../../support/calls/recorded-calls.js";
import { asOwner } from "../../support/databases.js";
import { logged } from "../../support/logged.js";

const world = new CallWorld();
let test: TestApp;
let recorded: RecordedCalls;

beforeAll(async () => {
  test = await world.start();
  recorded = new RecordedCalls(world, test);
});
afterAll(async () => test.app.close());

/** A recorded call that goes on, and what the recorder was told. */
async function ongoing() {
  const office = await recorded.office();
  const place = await recorded.calls.start(
    office.colleague,
    office.conversationId,
  );
  await recorded.calls.join(office.owner, place);
  await recorded.report(place, "EGRESS_ACTIVE");
  return { ...office, place, path: `/v1/calls/${place.callId}` };
}

describe("a call that must be recorded", () => {
  it("goes through the media server, and says it to everybody before they answer", async () => {
    const { owner, place, path } = await ongoing();
    const order = world.recorder.orders.find(
      ({ place: { callId } }) => callId === place.callId,
    );
    expect(order?.storageKey).toMatch(/^recordings\/[0-9a-f-]{36}\.mp4$/);
    expect(order?.storageKey).not.toContain(place.callId);
    expect(world.clients.last(owner.id, "CALL_RINGING")).toMatchObject({
      call: { route: "MEDIA_SERVER", recorded: true },
    });
    expect(world.clients.last(owner.id, "CALL_RECORDING_CHANGED")).toEqual({
      callId: place.callId,
      active: true,
    });
    await owner.get(path).expect(200);
  });

  it("isn't held when the recorder doesn't start, or there is none", async () => {
    const { owner, colleague, conversationId } = await recorded.office();
    const refused = async () =>
      (
        await colleague
          .post("/v1/calls", { conversationId, video: false })
          .expect(503)
      ).body as { code: string };
    world.recorder.starts = false;
    expect((await refused()).code).toBe("RECORDING_UNAVAILABLE");
    world.recorder.starts = true;
    world.recorder.isThere = false;
    expect((await refused()).code).toBe("RECORDING_UNAVAILABLE");
    world.recorder.isThere = true;
    expect(world.clients.typesFor(owner.id)).toEqual([]);
    const list = await owner.get("/v1/recordings").expect(200);
    expect(list.body).toEqual({ items: [] });
  });

  it("isn't started when the disk of the server is too full, and others are", async () => {
    const { owner, colleague, conversationId } = await recorded.office();
    const running = await recorded.calls.start(colleague, conversationId);
    world.space.usedPercent = 90;
    // Whoever joins isn't asked for space.
    await recorded.calls.join(owner, running);
    await owner.post(`/v1/calls/${running.callId}/end`).expect(204);
    const { body } = (await colleague
      .post("/v1/calls", { conversationId, video: false })
      .expect(503)) as { body: unknown };
    expect(body).toMatchObject({ code: "RECORDING_SPACE_FULL" });
    expect(JSON.stringify(body)).not.toMatch(/90|percent/i);
    world.policies.set(owner.organizationId, { recordingEnabled: false });
    await colleague
      .post("/v1/calls", { conversationId, video: false })
      .expect(201);
    world.space.usedPercent = 40;
  });
});

describe("the end of a recording", () => {
  it("is a file that an owner can play, and a mark in the message of the call", async () => {
    const { owner, colleague, place, id } = await recorded.recorded();
    const { body } = (await owner.get(`/v1/recordings/${id}`).expect(200)) as {
      body: unknown;
    };
    expect(body).toMatchObject({
      callId: place.callId,
      status: "READY",
      conversationType: "DIRECT",
      startedBy: { userId: colleague.id },
      sizeBytes: 4096,
      durationSeconds: 61,
      contentType: "video/mp4",
    });
    expect(
      (body as { participants: { userId: string }[] }).participants
        .map(({ userId }) => userId)
        .sort(),
    ).toEqual([owner.id, colleague.id].sort());
    await expect
      .poll(
        () =>
          world.messages.written.get(place.callId)?.recorded === true ||
          world.messages.marked.has(place.callId),
      )
      .toBe(true);
    expect(world.recorder.stopped).toContain(
      (await recorded.rowOf(place)).reference,
    );
  });

  it("tells the owners and nobody else when the recorder failed", async () => {
    const { owner, colleague, place, path } = await ongoing();
    await recorded.report(place, "EGRESS_FAILED");
    await recorded.report(place, "EGRESS_FAILED");
    expect(world.clients.last(owner.id, "RECORDING_FAILED")).toEqual({
      callId: place.callId,
      conversationId: expect.any(String) as string,
    });
    expect(world.clients.typesFor(colleague.id)).not.toContain(
      "RECORDING_FAILED",
    );
    expect(
      world.clients.last(colleague.id, "CALL_RECORDING_CHANGED"),
    ).toMatchObject({ active: false });
    await owner.get(path).expect(200);
    const mails = () =>
      test.emails.sent.filter(({ to }) =>
        [owner.email, colleague.email].includes(to),
      );
    await expect.poll(() => mails().length).toBe(1);
    expect(mails()[0]).toMatchObject({ to: owner.email });
    expect(mails()[0]?.text).toContain("/recordings");
    expect(mails()[0]?.text).not.toContain(place.callId);
  });

  it("is a failure when the file isn't there, and when the recorder forgot it", async () => {
    const first = await ongoing();
    await recorded.report(first.place, "EGRESS_COMPLETE", [
      { size: "10", duration: "1" },
    ]);
    expect((await recorded.rowOf(first.place)).status).toBe("FAILED");
    const second = await ongoing();
    world.recorder.reports.clear();
    world.rooms.enter(second.place, second.owner.id);
    await test.app.get(CallWatch).look(second.place);
    expect((await recorded.rowOf(second.place)).status).toBe("FAILED");
  });

  it("is noticed without an event too", async () => {
    const { owner, place, path } = await ongoing();
    await owner.post(`${path}/end`).expect(204);
    const { key, reference } = await recorded.rowOf(place);
    world.storage.files.add(key);
    world.recorder.reports.set(reference, {
      state: "DONE",
      sizeBytes: 5,
      durationSeconds: 1,
    });
    await test.app.get(CallRecorder).check(place, { isCallOver: true });
    expect((await recorded.rowOf(place)).status).toBe("READY");
  });

  it("leaves nothing of a call that nobody answered", async () => {
    const { owner, colleague, conversationId } = await recorded.office();
    const place = await recorded.calls.start(colleague, conversationId);
    const { id, reference } = await recorded.rowOf(place);
    await test.app.get(CallClock).stopRinging(place);
    await expect.poll(() => world.recorder.stopped).toContain(reference);
    await owner.get(`/v1/recordings/${id}`).expect(404);
    await recorded.report(place, "EGRESS_ABORTED");
    expect(world.clients.typesFor(owner.id)).not.toContain("RECORDING_FAILED");
  });
});

it("writes no file, room or reference of a recording into the log", async () => {
  let secrets: string[] = [];
  const lines = await logged(async () => {
    const { place, owner, id } = await recorded.recorded();
    const { key, reference } = await recorded.rowOf(place);
    secrets = [
      key,
      reference,
      `${place.organizationId}.${place.callId}`,
      "storage.test",
    ];
    await owner.post(`/v1/recordings/${id}/links`, { use: "PLAY" }).expect(200);
    const failing = await ongoing();
    await recorded.report(failing.place, "EGRESS_FAILED");
  });
  for (const secret of secrets) expect(lines).not.toContain(secret);
});

it("keeps the number of a recorded call in the database apart for each organization", async () => {
  const { id } = await recorded.recorded();
  const other = await test.people.member("owner");
  const rows = await asOwner(
    other.organizationId,
    "select id from calls.recordings where id = $1",
    [id],
  );
  expect(rows).toEqual([]);
});
