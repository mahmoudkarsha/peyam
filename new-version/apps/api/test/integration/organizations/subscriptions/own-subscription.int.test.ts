import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ServerSettings } from "@/contexts/organizations/features/organization-settings/application/ports/server-settings.js";
import { OrganizationPolicies } from "@/contexts/organizations/index.js";
import { startApp, type TestApp } from "../../../support/app.js";
import { ask } from "../../../support/operations/console.js";
import {
  agree,
  customerOf,
  days,
  LONG_AGO_MS,
} from "../../../support/organizations/subscriptions.js";
import { outcomeOf } from "../../../support/organizations/members.js";

let test: TestApp;
beforeAll(async () => {
  const abilities = {
    groupCallsAvailable: true,
    recordingAvailable: true,
    maxUploadSizeBytes: 1024,
  };
  test = await startApp({
    receives: false,
    fakes: [{ of: ServerSettings, value: { abilities: () => abilities } }],
  });
});
afterAll(async () => test.app.close());

describe("the plan of somebody's own customer", () => {
  it("is for owners and admins, and shows numbers without our note", async () => {
    const owner = await test.people.member("owner");
    const admin = await test.people.member("admin", owner);
    const member = await test.people.member("member", owner);
    await ask(
      "update organizations.subscriptions set note = 'pays late' where customer_id = $1",
      [await customerOf(owner.organizationId)],
    );

    const answer = await owner.get("/v1/subscription").expect(200);

    expect(answer.body).toMatchObject({
      plan: { name: "Enterprise" },
      paidBy: "HAND",
      access: "FULL",
      limits: { members: null, recording: true },
      usage: { members: 3, storageBytes: 0, storageLevel: "NORMAL" },
    });
    expect(JSON.stringify(answer.body)).not.toContain("pays late");
    await admin.get("/v1/subscription").expect(200);
    for (const path of ["/v1/subscription", "/v1/plans"])
      expect(outcomeOf(await member.get(path))).toBe("403 FORBIDDEN");
  });

  it("is never that of another customer", async () => {
    const [mia, tom] = [
      await test.people.member("owner"),
      await test.people.member("owner"),
    ];
    await agree(mia.organizationId, { members: 41 });
    await agree(tom.organizationId, { members: 42 });

    const of = async (who: typeof mia) =>
      (await who.get("/v1/subscription").expect(200)).body as object;

    expect(await of(mia)).toMatchObject({ limits: { members: 41 } });
    expect(await of(tom)).toMatchObject({ limits: { members: 42 } });
  });

  it("comes with the plans that they can ask for, and can still be read after the end", async () => {
    const owner = await test.people.member("owner");
    await agree(owner.organizationId, { endsInMs: LONG_AGO_MS });

    const own = await owner.get("/v1/subscription").expect(200);
    const plans = await owner.get("/v1/plans").expect(200);

    expect(own.body).toMatchObject({ access: "READ_ONLY" });
    const { items } = plans.body as { items: { name: string }[] };
    expect(items.map(({ name }) => name)).toEqual(
      expect.arrayContaining(["Starter", "Business", "Enterprise"]),
    );
    expect(items[0]).not.toHaveProperty("customerCount");
  });
});

describe("recording", () => {
  it("is off for a plan without it, and can't be switched on", async () => {
    const owner = await test.people.member("owner");
    await agree(owner.organizationId, { recording: false });

    const settings = test.app.get(OrganizationPolicies);

    expect(await settings.of(owner.organizationId)).toMatchObject({
      recordingEnabled: false,
      isReadOnly: false,
    });
    const answer = await owner.patch("/v1/organization-settings", {
      recordingEnabled: true,
    });
    expect(outcomeOf(answer)).toBe("403 FEATURE_NOT_IN_PLAN");
  });

  it("is off for a customer whose plan has ended, and everybody sees why", async () => {
    const member = await test.people.member("member");
    await agree(member.organizationId, { endsInMs: days(-1), paidBy: "TRIAL" });

    const answer = await member.get("/v1/organization-settings").expect(200);

    expect(answer.body).toMatchObject({ isReadOnly: true });
  });
});
