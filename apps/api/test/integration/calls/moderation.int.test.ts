import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { TestApp } from "../../support/app.js";
import { CallWorld } from "../../support/calls/call-world.js";
import { MediaCalls } from "../../support/calls/media-calls.js";
import {
  codeOf,
  entriesAbout,
  statuses,
} from "../../support/operations/console.js";
import type { Member, Person } from "../../support/people.js";

const world = new CallWorld();
let test: TestApp;
let calls: MediaCalls;
let superAdmin: Person;

beforeAll(async () => {
  test = await world.start();
  calls = new MediaCalls(world, test);
  superAdmin = await test.people.superAdmin();
});
afterAll(async () => test.app.close());

/** A group call that the plain member `host` started. The group's `admin` and the plain member `guest` are in it too, `outside` isn't. */
async function ongoing() {
  const { members, conversationId } = await calls.group(4);
  const [admin, host, guest, outside] = members as [
    Member,
    Member,
    Member,
    Member,
  ];
  const place = await calls.start(host, conversationId);
  await calls.join(admin, place);
  await calls.join(guest, place);
  for (const { id } of [admin, host, guest]) world.rooms.enter(place, id);
  const path = `/v1/calls/${place.callId}`;
  return { admin, host, guest, outside, place, conversationId, path };
}

const reasonFor = (userId: string) =>
  world.clients.last(userId, "CALL_ENDED")?.["reason"];

const actionsIn = async (conversationId: string) =>
  (await entriesAbout(conversationId)).map(({ action }) => action);

const MICROPHONE = { source: "MICROPHONE" } as const;

describe("who leads a call", () => {
  it("mutes and removes others, and ends it", async () => {
    const { host, guest, place, path } = await ongoing();
    const order = { userId: guest.id, source: "CAMERA" };
    await host.post(`${path}/mute`, order).expect(204);
    expect(world.rooms.muted).toContainEqual(order);
    await host.delete(`${path}/participants/${guest.id}`).expect(204);
    expect(reasonFor(guest.id)).toBe("REMOVED");
    await expect.poll(() => world.rooms.takenOut).toContain(guest.id);
    const again = await guest.post(`${path}/join`).expect(403);
    expect(codeOf(again)).toBe("CALL_REMOVED");
    const self = await host
      .delete(`${path}/participants/${host.id}`)
      .expect(422);
    expect(codeOf(self)).toBe("CALL_PARTICIPANT_IS_SELF");
    await host.post(`${path}/end`).expect(204);
    expect(reasonFor(host.id)).toBe("ENDED_BY_MODERATOR");
    await expect
      .poll(() => world.messages.written.has(place.callId))
      .toBe(true);
  });

  it("is an admin of the group too, who didn't start it", async () => {
    const { admin, host, guest, path } = await ongoing();

    await admin
      .post(`${path}/mute`, { userId: host.id, ...MICROPHONE })
      .expect(204);
    await admin.delete(`${path}/participants/${guest.id}`).expect(204);
    expect(reasonFor(guest.id)).toBe("REMOVED");
    await admin.post(`${path}/end`).expect(204);

    expect(reasonFor(host.id)).toBe("ENDED_BY_MODERATOR");
  });

  it("is an admin of the organization too, who is a plain member of the group", async () => {
    const { members } = await calls.group(1);
    const [host] = members as [Member];
    const boss = await test.people.member("admin", host);
    const withBoss = world.conversations.add("GROUP", [host.id, boss.id]);
    const place = await calls.start(host, withBoss);
    await calls.join(boss, place);

    await boss.post(`/v1/calls/${place.callId}/end`).expect(204);
  });

  it("is no plain member, and nobody who isn't in the call", async () => {
    const { host, guest, outside, conversationId, path } = await ongoing();
    const outcomes = async (who: Member) => {
      const answers = [
        await who.post(`${path}/mute`, { userId: host.id, ...MICROPHONE }),
        await who.delete(`${path}/participants/${host.id}`),
        await who.post(`${path}/end`),
      ];
      return new Set(answers.map(codeOf));
    };

    expect(await outcomes(guest)).toEqual(new Set(["FORBIDDEN"]));
    expect(await outcomes(outside)).toEqual(new Set(["CALL_NOT_JOINED"]));

    const { body } = (await host.get(path).expect(200)) as { body: unknown };
    expect(body).toMatchObject({ status: "ONGOING", myState: "JOINED" });
    expect(await actionsIn(conversationId)).toEqual([]);
  });
});

describe("a shared screen that somebody else stops", () => {
  const share = async (who: Member, callId: string) =>
    world.phoneOf(who).send("SCREEN_SHARING_SEND", { callId, active: true });
  const sharedIn = async (who: Member, path: string) => {
    const { body } = (await who.get(path).expect(200)) as { body: unknown };
    return (body as { screenSharedByUserId?: string }).screenSharedByUserId;
  };
  /** What everybody in the conversation heard, in its order. */
  const heardBy = (who: Member) =>
    world.clients
      .heardBy(who.id)
      .filter(({ type }) => type === "SCREEN_SHARING_CHANGED")
      .map(({ body }) => body);
  const mute = async ({ post }: Member, path: string, { id: userId }: Member) =>
    post(`${path}/mute`, { userId, source: "SCREEN" }).expect(204);

  it("is over for everybody, also when the app doesn't end it, and when it was off already", async () => {
    const { host, guest, outside, place, conversationId, path } =
      await ongoing();
    await share(guest, place.callId);
    await mute(host, path, guest);
    expect(await sharedIn(host, path)).toBeUndefined();

    // The stand-in keeps the track off now.
    await share(guest, place.callId);
    await mute(host, path, guest);
    expect(await sharedIn(host, path)).toBeUndefined();

    const said = (active: boolean) =>
      expect.objectContaining({ userId: guest.id, active }) as object;
    expect(heardBy(outside)).toEqual([
      said(true),
      said(false),
      said(true),
      said(false),
    ]);
    expect(await actionsIn(conversationId)).toEqual(["call.participant-muted"]);
  });

  it("leaves the screen of somebody who took over in the meantime", async () => {
    const { admin, host, guest, place, conversationId, path } = await ongoing();
    await share(guest, place.callId);
    vi.spyOn(world.rooms, "mute").mockImplementationOnce(async () => {
      await share(admin, place.callId);
      return "MUTED";
    });

    await mute(host, path, guest);

    expect(await sharedIn(host, path)).toBe(admin.id);
    expect(heardBy(host).at(-1)).toMatchObject({
      userId: admin.id,
      active: true,
    });
    expect(await actionsIn(conversationId)).toEqual(["call.participant-muted"]);
  });

  it("is written down also when the call ended in the meantime", async () => {
    const { admin, host, guest, place, conversationId, path } = await ongoing();
    await share(guest, place.callId);
    vi.spyOn(world.rooms, "mute").mockImplementationOnce(async () => {
      await admin.post(`${path}/end`).expect(204);
      return "MUTED";
    });

    await mute(host, path, guest);

    await host.get(path).expect(404);
    expect(await actionsIn(conversationId)).toEqual([
      "call.ended",
      "call.participant-muted",
    ]);
  });
});

describe("the audit log", () => {
  /** The group's admin mutes somebody, removes them and ends the call. */
  async function moderated() {
    const call = await ongoing();
    const { admin, guest, path } = call;
    await admin
      .post(`${path}/mute`, { userId: guest.id, source: "SCREEN" })
      .expect(204);
    await admin.delete(`${path}/participants/${guest.id}`).expect(204);
    await admin.post(`${path}/end`).expect(204);
    return call;
  }

  it("tells the organization who did what to whom, in which conversation", async () => {
    const { admin, guest, place, conversationId } = await moderated();
    const owner = await test.people.member("owner", admin);

    const { body } = (await owner
      .get("/v1/audit-log-entries?action=call")
      .expect(200)) as { body: unknown };

    const entry = (action: string, metadata: object) =>
      expect.objectContaining({
        action,
        actorType: "USER",
        actorId: admin.id,
        targetType: "conversation",
        targetId: conversationId,
        metadata,
      }) as object;
    const userId = guest.id;
    expect((body as { items: object[] }).items).toEqual([
      entry("call.ended", {}),
      entry("call.participant-removed", { userId }),
      entry("call.participant-muted", { userId, source: "SCREEN" }),
    ]);
    expect(JSON.stringify(body)).not.toContain(place.callId);
  });

  it("tells a super admin that it happened, and not in which call or conversation, or to whom", async () => {
    const { admin, guest, place, conversationId } = await moderated();

    const { body } = (await superAdmin
      .get(
        `/v1/operations/audit-log-entries?action=call&organizationId=${admin.organizationId}`,
      )
      .expect(200)) as { body: unknown };

    const { items } = body as { items: { action: string }[] };
    expect(items.map(({ action }) => action)).toEqual([
      "call.ended",
      "call.participant-removed",
      "call.participant-muted",
    ]);
    const text = JSON.stringify(body);
    for (const id of [place.callId, conversationId, guest.id])
      expect(text).not.toContain(id);
  });

  it("has no mute that the media server didn't do", async () => {
    const { host, guest, place, conversationId, path } = await ongoing();
    const order = { userId: guest.id, ...MICROPHONE };
    world.rooms.answers = false;
    const failed = await host.post(`${path}/mute`, order);
    world.rooms.answers = true;
    expect(failed.status).toBe(503);
    expect(codeOf(failed)).toBe("MEDIA_SERVER_UNAVAILABLE");

    await world.rooms.takeOut(place, guest.id);
    const gone = await host.post(`${path}/mute`, order).expect(404);
    expect(codeOf(gone)).toBe("CALL_PARTICIPANT_NOT_FOUND");

    expect(await actionsIn(conversationId)).toEqual([]);
  });

  it("has one entry when it was off already, and when two end it at the same moment", async () => {
    const { admin, host, guest, conversationId, path } = await ongoing();
    const order = { userId: guest.id, ...MICROPHONE };
    await host.post(`${path}/mute`, order).expect(204);
    await host.post(`${path}/mute`, order).expect(204);

    const ends = await Promise.all(
      [admin, host].map(async ({ post }) => post(`${path}/end`)),
    );

    expect(statuses(ends)).toEqual([204, 404]);
    expect(await actionsIn(conversationId)).toEqual([
      "call.participant-muted",
      "call.ended",
    ]);
  });

  it("has nothing of a call that ends by itself", async () => {
    const { admin, host, guest, place, conversationId } = await ongoing();
    for (const who of [guest, host, admin])
      // oxlint-disable-next-line no-await-in-loop -- one after the other
      await world.phoneOf(who).send("CALL_HANG_UP", { callId: place.callId });

    expect(reasonFor(admin.id)).toBe("ENDED");
    expect(await actionsIn(conversationId)).toEqual([]);
  });
});
