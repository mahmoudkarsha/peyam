import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { SessionsEnded } from "@/contexts/authentication/index.js";
import { startApp, type TestApp } from "../../support/app.js";
import { ask, entriesBy } from "../../support/operations/console.js";
import { outcomeOf } from "../../support/organizations/members.js";
import { type Member, PASSWORD } from "../../support/people.js";
import { Browser } from "../../support/sign-up.js";

let test: TestApp;
beforeAll(async () => {
  test = await startApp({ receives: false });
});
afterAll(async () => test.app.close());

let owner: Member;
let member: Member;
beforeEach(async () => {
  owner = await test.people.member("owner");
  member = await test.people.member("member", owner);
});

/** Another device of somebody, which has entered no organization yet. */
const deviceOf = async ({ email }: Member) => {
  const browser = new Browser(test);
  await browser.signIn(email, PASSWORD);
  return browser;
};
const enter = async (device: Browser, organizationId: string) =>
  device
    .send()
    .post("/api/auth/organization/set-active", { organizationId })
    .expect(200);
const statusOf = async (device: Browser) =>
  (await device.send().get("/v1/me")).status;
/** What the other areas hear about somebody. */
const toldAbout = async (userId: string) => {
  const rows = await ask<{ payload: { values: SessionsEnded } }>(
    "select payload from outbox where subject = $1 and payload -> 'values' -> 'userIds' ? $2",
    [SessionsEnded.name, userId],
  );
  return rows.map(({ payload }) => payload.values);
};

describe("signing a member out", () => {
  it("ends every login of theirs at the very next request", async () => {
    const admin = await test.people.member("admin", owner);
    const phone = await deviceOf(member);

    await admin.delete(`/v1/members/${member.id}/sessions`).expect(204);

    expect((await member.get("/v1/me")).status).toBe(401);
    expect(await statusOf(phone)).toBe(401);
    await owner.get("/v1/me").expect(200);
    expect(await toldAbout(member.id)).toMatchObject([
      { reason: "SIGNED_OUT_BY_ADMIN" },
    ]);
    expect((await entriesBy(admin.id)).at(-1)).toMatchObject({
      action: "member.signed-out",
      organization_id: owner.organizationId,
    });
  });

  it("isn't for members, nor for an admin with an owner, nor for another organization", async () => {
    const admin = await test.people.member("admin", owner);
    const other = await test.people.member("owner");
    const end = async (who: Member, whom: Member) =>
      outcomeOf(await who.delete(`/v1/members/${whom.id}/sessions`));

    expect(await end(member, admin)).toBe("403 FORBIDDEN");
    expect(await end(admin, owner)).toBe("403 FORBIDDEN");
    expect(await end(other, member)).toBe("404 MEMBER_NOT_FOUND");

    await member.get("/v1/me").expect(200);
    await owner.get("/v1/me").expect(200);
  });
});

describe("signing everybody out", () => {
  it("leaves the one who does it, with all devices, and every other organization", async () => {
    const admin = await test.people.member("admin", owner);
    const phone = await deviceOf(admin);
    const other = await test.people.member("member");

    await admin.delete("/v1/member-sessions").expect(204);

    const after = [owner, member, admin, other].map(
      async (who) => (await who.get("/v1/me")).status,
    );
    expect(await Promise.all(after)).toEqual([401, 401, 200, 200]);
    expect(await statusOf(phone)).toBe(200);
    expect((await entriesBy(admin.id)).at(-1)).toMatchObject({
      action: "organization.members-signed-out",
      after: { count: 2 },
    });
  });
});

describe("one device for each person", () => {
  const oneDevice = async (singleDevice: boolean) =>
    owner.patch("/v1/organization-settings", { singleDevice }).expect(200);

  it("ends the other logins when a new one enters the organization", async () => {
    await oneDevice(true);
    const phone = await deviceOf(member);
    await member.get("/v1/me").expect(200);

    await enter(phone, owner.organizationId);

    expect((await member.get("/v1/me")).status).toBe(401);
    expect(await statusOf(phone)).toBe(200);
    expect(await toldAbout(member.id)).toMatchObject([
      {
        reason: "SIGNED_IN_ELSEWHERE",
        keptSessionId: expect.any(String) as string,
      },
    ]);
  });

  it("leaves one of two that enter at the same moment", async () => {
    await oneDevice(true);
    const devices = [await deviceOf(member), await deviceOf(member)];

    await Promise.all(
      devices.map(async (device) =>
        device.send().post("/api/auth/organization/set-active", {
          organizationId: owner.organizationId,
        }),
      ),
    );

    const after = await Promise.all(devices.map(statusOf));
    expect(after.toSorted((a, b) => a - b)).toEqual([200, 401]);
  });

  it("ends nobody at the moment when it is switched on, or where it isn't", async () => {
    const phone = await deviceOf(member);
    await enter(phone, owner.organizationId);

    await oneDevice(true);

    await member.get("/v1/me").expect(200);
    expect(await statusOf(phone)).toBe(200);
  });
});
