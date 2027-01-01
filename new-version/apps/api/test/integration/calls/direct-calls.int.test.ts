import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { CallClock } from "@/contexts/calls/features/calls/application/call-clock.service.js";
import { CallWatch } from "@/contexts/calls/features/calls/application/call-watch.service.js";
import type { TestApp } from "../../support/app.js";
import { CallWorld, type Phone } from "../../support/calls/call-world.js";
import { asOwner } from "../../support/databases.js";
import { logged } from "../../support/logged.js";
import type { Member } from "../../support/people.js";

const world = new CallWorld();
let test: TestApp;

beforeAll(async () => {
  test = await world.start();
});
afterAll(async () => test.app.close());

/** Two colleagues, each with a phone, and their conversation. */
async function two() {
  const ana = await test.people.member("member");
  const ben = await test.people.member("member", ana);
  const conversationId = world.conversations.add("DIRECT", [ana.id, ben.id]);
  return {
    ana,
    ben,
    conversationId,
    anasPhone: world.phoneOf(ana),
    bensPhone: world.phoneOf(ben),
  };
}

const start = async (phone: Phone, conversationId: string, video = false) => {
  const reply = await phone.send("CALL_START", { conversationId, video });
  return (reply as { connection: { callId: string } }).connection.callId;
};

/** A call that rings. */
async function ringing() {
  const those = await two();
  const callId = await start(those.anasPhone, those.conversationId);
  await those.anasPhone.send("CALL_OFFER", { callId, offer: "sdp-of-ana" });
  return {
    ...those,
    callId,
    of: { organizationId: those.ana.organizationId, callId },
  };
}

/** A call that somebody took. */
async function ongoing() {
  const call = await ringing();
  const { bensPhone, callId } = call;
  await bensPhone.send("CALL_ANSWER", { callId, answer: "sdp-of-ben" });
  return call;
}

const statusOf = async ({ organizationId }: Member, callId: string) => {
  const [row] = await asOwner<{ status: string }>(
    organizationId,
    "select status from calls.calls where id = $1",
    [callId],
  );
  return row?.status;
};

describe("a call from one person to the other", () => {
  it("rings only when the offer is there, and shows it to who is called", async () => {
    const { ana, ben, anasPhone, conversationId } = await two();
    const reply = await anasPhone.send("CALL_START", {
      conversationId,
      video: true,
    });
    const { connection } = reply as { connection: { callId: string } };
    const { callId } = connection;
    expect(connection).toEqual({
      callId,
      conversationId,
      route: "DIRECT",
      video: true,
      recorded: false,
    });
    await ana.get(`/v1/calls/${callId}`).expect(404);
    await anasPhone.send("CALL_OFFER", { callId, offer: "sdp-of-ana" });
    const { body } = (await ben.get(`/v1/calls/${callId}`).expect(200)) as {
      body: unknown;
    };
    expect(body).toMatchObject({
      status: "RINGING",
      myState: "RINGING",
      offer: "sdp-of-ana",
      startedBy: { userId: ana.id },
      participants: [{ userId: ana.id }],
    });
    expect(world.clients.last(ben.id, "CALL_RINGING")).toEqual({ call: body });
    expect(world.clients.typesFor(ana.id)).toEqual([]);
    const seen = await ana.get("/v1/calls").expect(200);
    expect(seen.body).toMatchObject({
      items: [{ id: callId, myState: "JOINED" }],
    });
    expect(JSON.stringify(seen.body)).not.toContain("sdp-of-ana");
  });

  it("connects the two connections, with the candidates that came early", async () => {
    const { ana, ben, anasPhone, bensPhone, callId } = await ringing();
    const send = async (phone: Phone, text: string) =>
      phone.send("ICE_CANDIDATE_SEND", {
        callId,
        candidate: { candidate: text },
      });
    await send(anasPhone, "early");
    await bensPhone.send("CALL_ANSWER", { callId, answer: "sdp-of-ben" });
    await send(anasPhone, "late");
    await send(bensPhone, "back");
    expect(world.clients.last(ana.id, "CALL_ANSWERED")).toEqual({
      callId,
      answer: "sdp-of-ben",
    });
    const candidatesFor = (userId: string) =>
      world.clients
        .heardBy(userId)
        .filter(({ type }) => type === "ICE_CANDIDATE_ADDED")
        .map(({ body, connectionId }) => ({ body, connectionId }));
    const added = (candidate: string, { connectionId }: Phone) => ({
      body: { callId, candidate: { candidate } },
      connectionId,
    });
    expect(candidatesFor(ben.id)).toEqual([
      added("early", bensPhone),
      added("late", bensPhone),
    ]);
    expect(candidatesFor(ana.id)).toEqual([added("back", anasPhone)]);
  });

  it("is over for the other devices of who answered", async () => {
    const { ben, bensPhone, callId } = await ongoing();
    const over = world.clients
      .heardBy(ben.id)
      .find(({ type }) => type === "CALL_ENDED");
    expect(over).toMatchObject({
      body: { callId, reason: "ANSWERED_ELSEWHERE" },
      except: { connectionId: bensPhone.connectionId },
    });
    await expect(
      world.phoneOf(ben).send("CALL_ANSWER", { callId, answer: "again" }),
    ).rejects.toMatchObject({ code: "CALL_NOT_RINGING" });
  });

  it("is carried only by its two connections", async () => {
    const { ana, callId } = await ongoing();
    const stranger = await test.people.member("member", ana);
    const candidate = { candidate: "x" };
    await expect(
      world.phoneOf(ana).send("ICE_CANDIDATE_SEND", { callId, candidate }),
    ).rejects.toMatchObject({ code: "CALL_NOT_JOINED" });
    await expect(
      world.phoneOf(stranger).send("ICE_CANDIDATE_SEND", { callId, candidate }),
    ).rejects.toMatchObject({ code: "CALL_NOT_FOUND" });
    await expect(
      world.phoneOf(stranger).send("CALL_HANG_UP", { callId }),
    ).rejects.toMatchObject({ code: "CALL_NOT_FOUND" });
  });
});

describe("the end of a direct call", () => {
  it("comes when one of them hangs up, with one message", async () => {
    const { ana, ben, bensPhone, callId } = await ongoing();
    await bensPhone.send("CALL_HANG_UP", { callId });
    expect(world.clients.last(ana.id, "CALL_ENDED")).toMatchObject({
      callId,
      reason: "ENDED",
    });
    await ben.get(`/v1/calls/${callId}`).expect(404);
    await expect
      .poll(() => world.messages.written.get(callId))
      .toMatchObject({
        outcome: "COMPLETED",
        startedByUserId: ana.id,
        recorded: false,
      });
  });

  it("comes when the other one doesn't want it, over HTTP too", async () => {
    const { ana, ben, callId } = await ringing();
    await ben.post(`/v1/calls/${callId}/reject`).expect(204);
    expect(world.clients.last(ana.id, "CALL_ENDED")).toMatchObject({
      reason: "REJECTED",
    });
    await expect
      .poll(() => world.messages.written.get(callId)?.outcome)
      .toBe("MISSED");
  });

  it("comes after 45 seconds without an answer", async () => {
    const { ben, callId, of } = await ringing();
    const [job] = await asOwner<{ seconds: number }>(
      of.organizationId,
      `select extract(epoch from try_at - now())::int as seconds from outbox where subject = $1 and type = 'api.stop-ringing'`,
      [callId],
    );
    expect(job?.seconds).toBeGreaterThan(40);
    expect(job?.seconds).toBeLessThanOrEqual(45);
    await test.app.get(CallClock).stopRinging(of);
    expect(world.clients.last(ben.id, "CALL_ENDED")).toMatchObject({
      reason: "NO_ANSWER",
    });
  });

  it("comes when a connection is lost, and when nobody said that it was", async () => {
    const first = await ongoing();
    await first.anasPhone.lose();
    expect(world.clients.last(first.ben.id, "CALL_ENDED")).toMatchObject({
      reason: "FAILED",
    });
    const second = await ongoing();
    await test.app.get(CallWatch).look(second.of);
    expect(await statusOf(second.ana, second.callId)).toBe("ONGOING");
    world.clients.closed.add(second.bensPhone.connectionId);
    await test.app.get(CallWatch).look(second.of);
    expect(world.clients.last(second.ana.id, "CALL_ENDED")).toMatchObject({
      reason: "FAILED",
    });
  });

  it("comes without a message when no offer came", async () => {
    const { ana, ben, anasPhone, conversationId } = await two();
    const callId = await start(anasPhone, conversationId);
    await test.app
      .get(CallClock)
      .drop({ organizationId: ana.organizationId, callId });
    expect(world.clients.typesFor(ben.id)).toEqual([]);
    expect(world.clients.last(ana.id, "CALL_ENDED")).toMatchObject({
      reason: "FAILED",
    });
    await expect(
      anasPhone.send("CALL_OFFER", { callId, offer: "too-late" }),
    ).rejects.toMatchObject({ code: "CALL_NOT_FOUND" });
    expect(world.messages.written.has(callId)).toBe(false);
  });
});

describe("one call at a time", () => {
  it("is refused while the other one is called, and for both of them", async () => {
    const { ana, ben, bensPhone, callId, conversationId } = await ringing();
    const { body } = (await ben
      .post("/v1/calls", { conversationId, video: false })
      .expect(409)) as { body: unknown };
    expect(body).toMatchObject({ code: "CALL_IN_PROGRESS", callId });
    const cem = await test.people.member("member", ana);
    const withBen = world.conversations.add("DIRECT", [cem.id, ben.id]);
    await expect(start(world.phoneOf(cem), withBen)).rejects.toMatchObject({
      code: "CALL_BUSY",
    });
    await bensPhone.send("CALL_ANSWER", { callId, answer: "sdp" });
    await expect(start(bensPhone, withBen)).rejects.toMatchObject({
      code: "CALL_ALREADY_JOINED",
    });
  });

  it("is one also when both call in the same moment", async () => {
    const { anasPhone, bensPhone, conversationId, ana } = await two();
    const starts = await Promise.allSettled(
      [anasPhone, bensPhone, anasPhone, bensPhone].map(async (phone) =>
        start(phone, conversationId),
      ),
    );
    expect(starts.filter(({ status }) => status === "fulfilled")).toHaveLength(
      1,
    );
    const rows = await asOwner(
      ana.organizationId,
      "select id from calls.calls where conversation_id = $1",
      [conversationId],
    );
    expect(rows).toHaveLength(1);
  });

  it("is one over two organizations", async () => {
    const { ana, anasPhone, conversationId } = await two();
    await start(anasPhone, conversationId);
    const other = await test.people.member("member");
    const there = { ...ana, organizationId: other.organizationId };
    const id = world.conversations.add("DIRECT", [ana.id, other.id]);
    await expect(start(world.phoneOf(there), id)).rejects.toMatchObject({
      code: "CALL_ALREADY_JOINED",
    });
  });
});

it("is never in a log: no offer, answer, candidate or address", async () => {
  const lines = await logged(async () => {
    const { anasPhone, bensPhone, callId } = await ringing();
    await anasPhone.send("ICE_CANDIDATE_SEND", {
      callId,
      candidate: { candidate: "candidate-203.0.113.9" },
    });
    await bensPhone.send("CALL_ANSWER", { callId, answer: "sdp-of-ben" });
    await bensPhone.send("CALL_HANG_UP", { callId });
    await expect.poll(() => world.messages.written.has(callId)).toBe(true);
  });
  expect(lines).not.toMatch(/sdp-of|203\.0\.113\.9/);
});

it("is refused when recording was switched on before the offer", async () => {
  const { ana, anasPhone, conversationId } = await two();
  const callId = await start(anasPhone, conversationId);
  world.policies.set(ana.organizationId, { recordingEnabled: true });
  await expect(
    anasPhone.send("CALL_OFFER", { callId, offer: "sdp" }),
  ).rejects.toMatchObject({ code: "CALL_NEEDS_MEDIA_SERVER" });
});
