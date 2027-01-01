import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  AccountBlocked,
  SessionsEnded,
} from "@/contexts/authentication/index.js";
import { CallLeavers } from "@/contexts/calls/features/calls/application/call-leavers.service.js";
import { CallWatch } from "@/contexts/calls/features/calls/application/call-watch.service.js";
import {
  MemberLeft,
  OrganizationSuspended,
} from "@/contexts/organizations/index.js";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { EventPublisher } from "@/shared/events/event-publisher.js";
import type { TestApp } from "../../support/app.js";
import { CallWorld } from "../../support/calls/call-world.js";
import { MediaCalls } from "../../support/calls/media-calls.js";
import { asOwner } from "../../support/databases.js";
import type { Member } from "../../support/people.js";

const world = new CallWorld();
let test: TestApp;
let calls: MediaCalls;

beforeAll(async () => {
  test = await world.start();
  calls = new MediaCalls(world, test);
});
afterAll(async () => test.app.close());

/** A group call of three who are all in it. */
async function ongoing() {
  const { members, conversationId } = await calls.group(3);
  const [ana, ben, cem] = members as [Member, Member, Member];
  const place = await calls.start(ana, conversationId);
  await calls.join(ben, place);
  await calls.join(cem, place);
  for (const { id } of members) world.rooms.enter(place, id);
  return {
    ana,
    ben,
    cem,
    place,
    conversationId,
    path: `/v1/calls/${place.callId}`,
  };
}

/** What another area says comes as a job, which takes a moment when the computer is busy. */
const SOON = { timeout: 10_000 };
const now = () => new Date().toISOString();
/** Somebody in another area says what happened, as they do it there: saved with their change. */
const tell = async (organizationId: string | undefined, event: object) => {
  const uow = test.app.get(UnitOfWork);
  const publish = async () =>
    test.app.get(EventPublisher).publishReliably([event]);
  await (organizationId === undefined
    ? uow.run(publish)
    : uow.runFor(organizationId, publish));
};
const peopleIn = async ({ get }: Member, path: string) => {
  const { body } = (await get(path)) as { body: unknown };
  const { participants = [] } = body as { participants?: { userId: string }[] };
  return participants.map(({ userId }) => userId).sort();
};
const sessionOf = async ({ organizationId }: Member, userId: string) => {
  const [row] = await asOwner<{ id: string }>(
    organizationId,
    "select session_id as id from calls.call_participants where user_id = $1 and state = 'JOINED'",
    [userId],
  );
  return row?.id;
};

describe("somebody is out of a call", () => {
  it("when they leave the organization, and their connection to the room ends", async () => {
    const { ana, ben, cem, place, path } = await ongoing();
    await tell(
      place.organizationId,
      new MemberLeft(place.organizationId, ben.id, now()),
    );
    await expect
      .poll(() => peopleIn(ana, path), SOON)
      .toEqual([ana.id, cem.id].sort());
    await expect.poll(() => world.rooms.takenOut, SOON).toContain(ben.id);
  });

  it("when they are blocked, or signed out by an admin", async () => {
    const { ana, ben, cem, path } = await ongoing();
    await tell(undefined, new AccountBlocked(ben.id, now()));
    await expect
      .poll(() => peopleIn(ana, path), SOON)
      .toEqual([ana.id, cem.id].sort());
    await tell(
      undefined,
      new SessionsEnded([cem.id], "SIGNED_OUT_BY_ADMIN", now()),
    );
    await expect.poll(() => peopleIn(ana, path), SOON).toEqual([ana.id]);
  });

  it("only with the login that ended", async () => {
    const { ana, ben, cem, path } = await ongoing();
    const kept = await sessionOf(ana, ben.id);
    expect(kept).toBeDefined();
    await tell(
      undefined,
      new SessionsEnded([ben.id], "SIGNED_IN_ELSEWHERE", now(), kept),
    );
    await tell(
      undefined,
      new SessionsEnded([cem.id], "SIGNED_IN_ELSEWHERE", now(), kept),
    );
    await expect
      .poll(() => peopleIn(ana, path), SOON)
      .toEqual([ana.id, ben.id].sort());
  });

  it("when they leave the group", async () => {
    const { ana, ben, cem, place, conversationId, path } = await ongoing();
    await test.app
      .get(CallLeavers)
      .leftConversation(place.organizationId, conversationId, ben.id);
    expect(await peopleIn(ana, path)).toEqual([ana.id, cem.id].sort());
  });

  it("within a minute, also when nobody said it", async () => {
    const { ana, ben, cem, place, conversationId, path } = await ongoing();
    world.conversations.leave(conversationId, ben.id);
    // They logged out themselves: no event says that.
    await cem.post("/api/auth/sign-out", {}).expect(200);
    await test.app.get(CallWatch).look(place);
    expect(await peopleIn(ana, path)).toEqual([ana.id]);
  });
});

describe("a call is over", () => {
  it("when the organization is suspended", async () => {
    const { ana, place } = await ongoing();
    await tell(
      place.organizationId,
      new OrganizationSuspended(place.organizationId, now()),
    );
    await expect
      .poll(() => world.clients.last(ana.id, "CALL_ENDED"), SOON)
      .toMatchObject({ reason: "ENDED_BY_MODERATOR" });
  });

  it("when its group is deleted, and those who were in it still hear it", async () => {
    const { ana, place, conversationId } = await ongoing();
    world.conversations.delete(conversationId);
    await test.app
      .get(CallLeavers)
      .conversationDeleted(place.organizationId, conversationId);
    expect(world.clients.last(ana.id, "CALL_ENDED")).toMatchObject({
      callId: place.callId,
      reason: "ENDED_BY_MODERATOR",
    });
  });
});
