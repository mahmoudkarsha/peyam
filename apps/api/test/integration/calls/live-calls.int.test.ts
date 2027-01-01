import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { LiveSender } from "@/shared/live/live-sender.js";
import { CallSockets, callsOf } from "../../support/calls/call-sockets.js";
import {
  add,
  direct,
  group,
  history,
  remove,
} from "../../support/chat/chat.js";
import type { Answer, LiveClient } from "../../support/live/live-client.js";
import { secondDeviceOf } from "../../support/live/second-device.js";
import type { Member } from "../../support/people.js";

/* Over real sockets, with the real conversations. Only the media server is a stand-in. */

let sockets: CallSockets;
beforeAll(async () => {
  sockets = await CallSockets.start();
});
afterAll(async () => sockets.app.close());
afterEach(() => {
  sockets.leaveAll();
});

const SOON = { timeout: 10_000 };
const codeOf = ({ problem }: Answer) => problem?.code;
const candidateOf = (text: string) => ({ candidate: text });

/** Somebody starts a call over the live connection. */
async function startOn(
  client: LiveClient,
  conversationId: string,
): Promise<{ callId: string; connection: object }> {
  const answer = await client.send("CALL_START", {
    conversationId,
    video: false,
  });
  expect(answer).toMatchObject({ ok: true });
  const { connection } = answer as unknown as {
    connection: { callId: string };
  };
  return { callId: connection.callId, connection };
}

/** Everything that was sent to these people before has arrived: it goes through one stream, in its order. */
async function settled(people: readonly Member[], clients: LiveClient[]) {
  const live = sockets.app.get(LiveSender);
  await Promise.all(
    people.map(async ({ id, organizationId }) =>
      live.toPeople(organizationId, [id], { type: "SETTLED", body: {} }),
    ),
  );
  await Promise.all(clients.map(async (one) => one.hears("SETTLED")));
}

/** Ana calls Ben, who has two devices. A colleague and somebody of another organization are connected too. */
async function ringing() {
  const { people } = sockets.test;
  const ana = await people.member("member");
  const ben = await people.member("member", ana);
  const colleague = await people.member("admin", ana);
  const stranger = await people.member("owner");
  const { id: conversationId } = await direct(ana, ben);
  const anas = await sockets.device(ana);
  const phone = await sockets.device(ben);
  const laptop = await sockets.device(await secondDeviceOf(sockets.test, ben));
  const others = await sockets.devices(colleague, stranger);
  const { callId } = await startOn(anas, conversationId);
  await anas.send("CALL_OFFER", { callId, offer: "sdp-of-ana" });
  await Promise.all([
    phone.hears("CALL_RINGING"),
    laptop.hears("CALL_RINGING"),
  ]);
  return {
    ana,
    ben,
    colleague,
    stranger,
    conversationId,
    callId,
    anas,
    phone,
    laptop,
    others,
  };
}

/** Ben took it on his phone. */
async function talking() {
  const call = await ringing();
  const { anas, phone, callId } = call;
  const answer = { callId, answer: "sdp-of-ben" };
  expect(await phone.send("CALL_ANSWER", answer)).toEqual({ ok: true });
  await anas.hears("CALL_ANSWERED");
  return call;
}

/** A call of a group of three, and all of them are in its room. An admin made the group. */
async function inGroup() {
  const { people } = sockets.test;
  const ana = await people.member("admin");
  const ben = await people.member("member", ana);
  const cem = await people.member("member", ana);
  const { id: conversationId } = await group(ana, [ben, cem]);
  const clients = await sockets.devices(ana, ben, cem);
  const [anas, bens, cems] = clients as [LiveClient, LiveClient, LiveClient];
  const { callId, connection } = await startOn(anas, conversationId);
  const place = { organizationId: ana.organizationId, callId };
  await sockets.calls.join(ben, place);
  await sockets.calls.join(cem, place);
  for (const { id } of [ana, ben, cem]) sockets.world.rooms.enter(place, id);
  return {
    ana,
    ben,
    cem,
    conversationId,
    callId,
    connection,
    place,
    anas,
    bens,
    cems,
  };
}

const peopleIn = async (who: Member, callId: string) => {
  const { body } = (await who.get(`/v1/calls/${callId}`)) as { body: unknown };
  const { participants = [] } = body as { participants?: { userId: string }[] };
  return participants.map(({ userId }) => userId).sort();
};

describe("a call between two people", () => {
  it("goes from the first ring to the message in their conversation", async () => {
    const { ana, ben, anas, phone, callId, conversationId } = await talking();
    const from = async (client: LiveClient, text: string) =>
      client.send("ICE_CANDIDATE_SEND", {
        callId,
        candidate: candidateOf(text),
      });
    await from(anas, "of-ana");
    await from(phone, "of-ben");

    expect(await phone.hears("ICE_CANDIDATE_ADDED")).toEqual([
      { callId, candidate: candidateOf("of-ana") },
    ]);
    expect(await anas.hears("ICE_CANDIDATE_ADDED")).toEqual([
      { callId, candidate: candidateOf("of-ben") },
    ]);
    expect(anas.of("CALL_ANSWERED")).toEqual([
      { callId, answer: "sdp-of-ben" },
    ]);
    await phone.send("CALL_HANG_UP", { callId });
    const over = { callId, conversationId, reason: "ENDED" };
    expect(await anas.hears("CALL_ENDED")).toEqual([over]);
    await expect
      .poll(async () => (await history(ben, conversationId)).items, SOON)
      .toMatchObject([
        {
          type: "CALL",
          call: { callId, outcome: "COMPLETED", recorded: false },
        },
      ]);
    expect(await ana.get("/v1/calls").expect(200)).toHaveProperty(
      "body.items",
      [],
    );
  });

  it("shows who calls, with their name", async () => {
    const { ana, phone, callId } = await ringing();

    expect(phone.of("CALL_RINGING")).toMatchObject([
      {
        call: {
          id: callId,
          offer: "sdp-of-ana",
          recorded: false,
          startedBy: { userId: ana.id, name: "Mia Test" },
        },
      },
    ]);
  });

  it("is taken by one device, and the other one stops ringing", async () => {
    const { ana, ben, anas, phone, laptop, callId, conversationId } =
      await talking();

    const second = await laptop.send("CALL_ANSWER", { callId, answer: "no" });

    expect(codeOf(second)).toBe("CALL_NOT_RINGING");
    expect(await laptop.hears("CALL_ENDED")).toEqual([
      { callId, conversationId, reason: "ANSWERED_ELSEWHERE" },
    ]);
    await anas.send("ICE_CANDIDATE_SEND", {
      callId,
      candidate: candidateOf("x"),
    });
    await phone.hears("ICE_CANDIDATE_ADDED");
    await settled([ana, ben], [anas, phone, laptop]);
    expect(callsOf(phone)).not.toContain("CALL_ENDED");
    expect(callsOf(laptop)).toEqual(["CALL_RINGING", "CALL_ENDED"]);
    expect(anas.of("CALL_ANSWERED")).toHaveLength(1);
  });

  it("is over when the connection of one of them is gone", async () => {
    const { anas, phone, callId } = await talking();

    phone.leave();

    expect(await anas.hears("CALL_ENDED")).toMatchObject([
      { callId, reason: "FAILED" },
    ]);
  });
});

it("nobody can call a colleague who left the organization", async () => {
  const { people } = sockets.test;
  const ana = await people.member("owner");
  const ben = await people.member("member", ana);
  const { id: conversationId } = await direct(ana, ben);
  const anas = await sockets.device(ana);
  await ana.delete(`/v1/members/${ben.id}`).expect(204);

  const wanted = { conversationId, video: false };
  const answer = await anas.send("CALL_START", wanted);

  expect(codeOf(answer)).toBe("CALL_NOT_SUPPORTED");
});

it("everybody sees that a call is recorded before they answer", async () => {
  const { people } = sockets.test;
  const ana = await people.member("owner");
  const ben = await people.member("member", ana);
  const { id: conversationId } = await direct(ana, ben);
  await ana
    .patch("/v1/organization-settings", { recordingEnabled: true })
    .expect(200);
  const [anas, bens] = await sockets.devices(ana, ben);

  const answer = await anas?.send("CALL_START", {
    conversationId,
    video: false,
  });

  expect(answer).toMatchObject({
    connection: { route: "MEDIA_SERVER", recorded: true },
  });
  expect(await bens?.hears("CALL_RINGING")).toMatchObject([
    { call: { recorded: true } },
  ]);
});

describe("somebody who isn't in the conversation", () => {
  it("hears nothing of a call, and can do nothing with it", async () => {
    const { colleague, stranger, others, callId, phone } = await talking();
    const messages: readonly [string, object][] = [
      ["CALL_ANSWER", { callId, answer: "x" }],
      ["CALL_OFFER", { callId, offer: "x" }],
      ["ICE_CANDIDATE_SEND", { callId, candidate: candidateOf("x") }],
      ["CALL_REJECT", { callId }],
      ["CALL_HANG_UP", { callId }],
      ["SCREEN_SHARING_SEND", { callId, active: true }],
    ];
    const answers = await Promise.all(
      others.flatMap((client) =>
        messages.map(async ([type, body]) =>
          codeOf(await client.send(type, body)),
        ),
      ),
    );

    expect(new Set(answers)).toEqual(new Set(["CALL_NOT_FOUND"]));
    for (const who of [colleague, stranger]) {
      // oxlint-disable-next-line no-await-in-loop -- one after the other
      await who.get(`/v1/calls/${callId}`).expect(404);
      // oxlint-disable-next-line no-await-in-loop
      await who.post(`/v1/calls/${callId}/join`).expect(404);
    }
    await phone.send("CALL_HANG_UP", { callId });
    await settled([colleague, stranger], others);
    expect(others.map(callsOf)).toEqual([[], []]);
  });

  it("can't start one there, and can't join the one of a group", async () => {
    const { ana, conversationId, callId } = await inGroup();
    const { people } = sockets.test;
    const outside = await people.member("owner", ana);
    const stranger = await people.member("owner");
    const clients = await sockets.devices(outside, stranger);

    for (const [at, who] of [outside, stranger].entries()) {
      const wanted = { conversationId, video: false };
      // oxlint-disable-next-line no-await-in-loop -- one after the other
      const answer = await clients[at]?.send("CALL_START", wanted);
      expect(answer?.problem?.code).toBe("CONVERSATION_NOT_FOUND");
      // oxlint-disable-next-line no-await-in-loop
      await who.post(`/v1/calls/${callId}/join`).expect(404);
    }

    await ana.post(`/v1/calls/${callId}/end`).expect(204);
    await settled([outside, stranger], clients);
    expect(clients.map(callsOf)).toEqual([[], []]);
  });
});

describe("a call of a group", () => {
  it("rings for everybody, gives each their own token, and ends for all", async () => {
    const { ana, ben, cem, connection, callId, ...rest } = await inGroup();
    const { anas, bens, cems, conversationId } = rest;
    expect(connection).toMatchObject({
      route: "MEDIA_SERVER",
      recorded: false,
    });
    expect(JSON.stringify(connection)).toContain(`token-of-${ana.id}`);
    expect(callsOf(bens)).toEqual(
      expect.arrayContaining(["CALL_STARTED", "CALL_RINGING"]),
    );
    expect(callsOf(anas)).not.toContain("CALL_RINGING");
    expect(await peopleIn(ana, callId)).toEqual(
      [ana.id, ben.id, cem.id].sort(),
    );

    await ana.post(`/v1/calls/${callId}/end`).expect(204);

    for (const client of [anas, bens, cems])
      // oxlint-disable-next-line no-await-in-loop -- one after the other
      expect((await client.hears("CALL_ENDED")).at(-1)).toMatchObject({
        callId,
        conversationId,
      });
  });

  it("goes on without somebody who is taken out of the group", async () => {
    const { ana, ben, cem, callId, conversationId } = await inGroup();

    await remove(ana, conversationId, ben).expect(204);

    await expect
      .poll(async () => peopleIn(ana, callId), SOON)
      .toEqual([ana.id, cem.id].sort());
    await expect
      .poll(() => sockets.world.rooms.takenOut, SOON)
      .toContain(ben.id);
    await ben.post(`/v1/calls/${callId}/join`).expect(404);
    await add(ana, conversationId, [ben]);
    await ben.post(`/v1/calls/${callId}/join`).expect(200);
  });

  it("goes on without somebody who signs out", async () => {
    const { ana, ben, cem, callId } = await inGroup();

    await ben.post("/api/auth/sign-out").expect(200);

    await expect
      .poll(async () => peopleIn(ana, callId), SOON)
      .toEqual([ana.id, cem.id].sort());
    await expect
      .poll(() => sockets.world.rooms.takenOut, SOON)
      .toContain(ben.id);
  });

  it("goes on with somebody who only closes the app", async () => {
    const { ana, ben, bens, callId } = await inGroup();

    bens.leave();

    // The call is asked about them when the connection is gone, and nothing changes.
    await expect
      .poll(async () => {
        const answer = await ana.get(`/v1/presences?userId=${ben.id}`);
        return answer.body as unknown;
      }, SOON)
      .toMatchObject({ items: [{ online: false }] });
    expect(await peopleIn(ana, callId)).toContain(ben.id);
  });

  it("is over when the group is deleted", async () => {
    const { ana, callId, conversationId } = await inGroup();

    await ana.delete(`/v1/conversations/${conversationId}`).expect(204);

    await expect
      .poll(async () => (await ana.get(`/v1/calls/${callId}`)).status, SOON)
      .toBe(404);
  });
});
