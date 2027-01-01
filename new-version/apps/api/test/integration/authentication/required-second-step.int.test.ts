import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ask } from "../../support/operations/console.js";
import { CUSTOMERS } from "../../support/operations/customers.js";
import { connect } from "../../support/live/live-client.js";
import { type LiveApp, startLiveApp } from "../../support/live/live-app.js";
import { outcomeOf } from "../../support/organizations/members.js";
import { type Member, PASSWORD, type Person } from "../../support/people.js";
import { WEB } from "../../support/requests.js";
import { addSecondFactor, logInWithBoth } from "../../support/second-factor.js";

const SETTINGS = "/v1/organization-settings";
const REQUIRED = "403 SECOND_STEP_REQUIRED";

let test: LiveApp;
beforeAll(async () => {
  test = await startLiveApp();
});
afterAll(async () => test.app.close());

/** Switches the second step on and logs in with it, in the same organization. */
const withSecondStep = async (member: Member): Promise<Member> => {
  const again = await test.people.withSecondStep(member);
  await activate(again);
  return again;
};
const activate = async ({ organizationId, ...who }: Member) =>
  who.post("/api/auth/organization/set-active", { organizationId }).expect(200);
/** An organization whose owner asks for it. */
const strict = async () => {
  const owner = await withSecondStep(await test.people.member("owner"));
  const member = await test.people.member("member", owner);
  await owner.patch(SETTINGS, { secondStepRequired: true }).expect(200);
  return { owner, member };
};
const disable = async (who: Person) =>
  who.post("/api/auth/two-factor/disable", { password: PASSWORD });

describe("a super admin without a second step", () => {
  it("reaches nothing of the console, until they have set it up and logged in with it", async () => {
    const admin = await test.people.person("super-admin");
    for (const path of [CUSTOMERS, "/v1/operations/plans"])
      expect(outcomeOf(await admin.get(path))).toBe(REQUIRED);
    await admin.get("/v1/me").expect(200);

    const code = await addSecondFactor(admin);

    const both = await logInWithBoth(test, admin, code);
    await both.get(CUSTOMERS).expect(200);
  });

  it("can't use a session from before, which is over", async () => {
    const admin = await test.people.person("super-admin");
    const old = await test
      .stranger({ Origin: WEB })
      .post("/api/auth/sign-in/email", {
        email: admin.email,
        password: PASSWORD,
      });
    const Cookie = (old.get("Set-Cookie") ?? [])
      .map((line) => line.split(";", 1)[0])
      .join("; ");

    await addSecondFactor(admin);

    const answer = await test.stranger({ Origin: WEB, Cookie }).get(CUSTOMERS);
    expect(answer.status).toBe(401);
  });

  it("isn't let in by a session that was made without it, whoever made that", async () => {
    const admin = await test.people.superAdmin();
    await ask("update sessions set second_step = false where user_id = $1", [
      admin.id,
    ]);

    expect(outcomeOf(await admin.get(CUSTOMERS))).toBe(REQUIRED);
  });

  it("can't switch it off again", async () => {
    const admin = await test.people.superAdmin();

    expect((await disable(admin)).status).toBe(403);
    await admin.get(CUSTOMERS).expect(200);
  });
});

describe("an organization that asks for a second step", () => {
  it("is made so only by an owner who has one", async () => {
    const owner = await test.people.member("owner");
    const change = async (who: Member) =>
      outcomeOf(await who.patch(SETTINGS, { secondStepRequired: true }));
    expect(await change(owner)).toBe("403 SECOND_FACTOR_NEEDED");
    const admin = await withSecondStep(
      await test.people.member("admin", owner),
    );
    expect(await change(admin)).toBe("403 FORBIDDEN");

    expect(await change(await withSecondStep(owner))).toBe("200");

    const entries = await ask<{ action: string; after: object }>(
      "select action, after from audit_log where actor_id = $1 and action = 'organization-settings.changed'",
      [owner.id],
    );
    expect(entries.at(-1)?.after).toMatchObject({ secondStepRequired: true });
  });

  it("refuses whoever has none, over HTTP and for live tickets, but not their own account", async () => {
    const { member } = await strict();

    for (const answer of [
      await member.get(SETTINGS),
      await member.post("/v1/live-tickets"),
      await member.patch("/v1/me/member-profile", { bio: "x" }),
    ])
      expect(outcomeOf(answer)).toBe(REQUIRED);

    await member.get("/v1/me").expect(200);
    const ready = await withSecondStep(member);
    await ready.get(SETTINGS).expect(200);
    await ready.post("/v1/live-tickets").expect(201);
  });

  it("ends the live connection of whoever has none", async () => {
    const owner = await withSecondStep(await test.people.member("owner"));
    const member = await test.people.member("member", owner);
    const [hers, his] = [
      await connect(test.address, owner),
      await connect(test.address, member),
    ];

    await owner.patch(SETTINGS, { secondStepRequired: true }).expect(200);

    expect(await his.hears("ENDED")).toHaveLength(1);
    expect(hers.of("ENDED")).toEqual([]);
    hers.leave();
  });

  it("isn't left open by switching it off, until the owner no longer asks for it", async () => {
    const { owner, member } = await strict();
    const ready = await withSecondStep(member);
    expect((await disable(ready)).status).toBe(403);

    await owner.patch(SETTINGS, { secondStepRequired: false }).expect(200);

    expect((await disable(ready)).status).toBe(200);
  });

  it("asks nothing of the same person in another organization", async () => {
    const { member } = await strict();
    const there = await test.people.join(
      member,
      await test.people.organization(),
      "member",
    );

    await there.get(SETTINGS).expect(200);

    await activate(member);
    expect(outcomeOf(await member.get(SETTINGS))).toBe(REQUIRED);
  });
});
