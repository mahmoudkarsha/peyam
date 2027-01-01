import { IsOptional } from "class-validator";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { LiveTimes } from "@/shared/live/live-times.js";
import { LiveMessages } from "@/shared/live/messages/live-messages.js";
import { connect } from "../../support/live/live-client.js";
import { type LiveApp, startLiveApp } from "../../support/live/live-app.js";
import type { Member } from "../../support/people.js";

/* The requests of owners and super admins themselves. The check of every minute is too late to help here. */

/** A message without content. */
class Nothing {
  @IsOptional()
  readonly note?: string;
}

let test: LiveApp;
beforeAll(async () => {
  test = await startLiveApp(
    Object.assign(new LiveTimes(), { checkMs: 10 * 60_000 }),
  );
  test.app.get(LiveMessages).on(
    {
      type: "MANAGING_SEND",
      needs: "auditLog:read",
      body: Nothing,
      limit: { name: "test-managing", count: 100, seconds: 60 },
    },
    async () => Promise.resolve(undefined),
  );
});
afterAll(async () => test.app.close());

const connected = async (who: Member) => connect(test.address, who);
async function ownerWithAdmin(): Promise<[Member, Member]> {
  const owner = await test.people.member("owner");
  return [owner, await test.people.member("admin", owner)];
}

describe("an open connection", () => {
  it("ends when an owner removes the person", async () => {
    const [owner, tom] = await ownerWithAdmin();
    const client = await connected(tom);

    await owner.delete(`/v1/members/${tom.id}`).expect(204);

    expect(await client.ended()).toEqual({ reason: "MEMBERSHIP_ENDED" });
  });

  it("ends when an owner signs the person out", async () => {
    const [owner, tom] = await ownerWithAdmin();
    const client = await connected(tom);

    await owner.delete(`/v1/members/${tom.id}/sessions`).expect(204);

    expect(await client.ended()).toEqual({ reason: "SIGNED_OUT_BY_ADMIN" });
  });

  it("ends when the platform signs the person out", async () => {
    const [, tom] = await ownerWithAdmin();
    const client = await connected(tom);
    const admin = await test.people.superAdmin();

    await admin.post(`/v1/operations/users/${tom.id}/sign-out`).expect(204);

    expect(await client.ended()).toEqual({ reason: "SIGNED_OUT_BY_ADMIN" });
  });

  it("allows less at once when the person gets a smaller role", async () => {
    const [owner, tom] = await ownerWithAdmin();
    const client = await connected(tom);
    expect(await client.send("MANAGING_SEND", {})).toMatchObject({ ok: true });

    await owner.patch(`/v1/members/${tom.id}`, { role: "MEMBER" }).expect(200);

    await expect
      .poll(async () => client.send("MANAGING_SEND", {}))
      .toMatchObject({ ok: false, problem: { code: "FORBIDDEN" } });
    client.leave();
  });
});

describe("the members of an organization", () => {
  it("are online or were here last, for who manages them, and only in their own organization", async () => {
    const [owner, tom] = await ownerWithAdmin();
    const client = await connected(tom);
    const shownTo = async (who: Member) => {
      const answer = await who.get("/v1/members").expect(200);
      const { items } = answer.body as {
        items: { userId: string; online: boolean; lastSeenAt?: string }[];
      };
      return items.find(({ userId }) => userId === tom.id);
    };

    const during = await shownTo(owner);
    client.leave();

    expect(during).toMatchObject({ online: true });
    expect(during).not.toHaveProperty("lastSeenAt");
    await expect
      .poll(async () => shownTo(owner))
      .toMatchObject({
        online: false,
        lastSeenAt: expect.any(String) as string,
      });
    const one = await owner.get(`/v1/members/${tom.id}`).expect(200);
    expect(one.body).toHaveProperty("lastSeenAt");
    expect(await shownTo(await test.people.member("owner"))).toBeUndefined();
  });
});

describe("the profiles of members", () => {
  it("say who is online", async () => {
    const [owner, tom] = await ownerWithAdmin();
    const client = await connected(tom);

    const answer = await owner
      .get(`/v1/member-profiles?userId=${tom.id}&userId=${owner.id}`)
      .expect(200);

    const { items } = answer.body as {
      items: { userId: string; online: boolean }[];
    };
    const online = new Map(items.map((item) => [item.userId, item.online]));
    expect(online).toEqual(
      new Map([
        [tom.id, true],
        [owner.id, false],
      ]),
    );
    client.leave();
  });
});
