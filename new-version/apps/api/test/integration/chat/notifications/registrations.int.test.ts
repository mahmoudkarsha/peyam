import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { startApp, type TestApp } from "../../../support/app.js";
import { ask } from "../../../support/operations/console.js";
import { outcomeOf } from "../../../support/organizations/members.js";
import type { Member } from "../../../support/people.js";
import { TestBrowser } from "../../../support/push/browser.js";
import {
  addPhone,
  type PushApp,
  registeredOf,
  startPushApp,
  subscribe,
} from "../../../support/push/push-app.js";

const SUBSCRIPTIONS = "/v1/push-subscriptions";

let test: PushApp;
let mia: Member;
let tom: Member;
beforeAll(async () => {
  test = await startPushApp();
});
afterAll(async () => test.app.close());
beforeEach(async () => {
  mia = await test.people.member("member");
  tom = await test.people.member("member", mia);
});

describe("the settings", () => {
  it("say what this server can do", async () => {
    expect((await mia.get("/v1/push-settings").expect(200)).body).toEqual({
      webPushEnabled: true,
      webPushPublicKey: "the-public-key",
      phonePushEnabled: true,
    });
    await test.stranger().get("/v1/push-settings").expect(401);
  });
});

describe("a browser", () => {
  it("keeps its ID when it subscribes again, and never shows its address", async () => {
    const endpoint = `https://push.example.com/${randomUUID()}`;
    const keys = new TestBrowser().keys;

    const first = await mia.post(SUBSCRIPTIONS, { endpoint, keys }).expect(201);
    const again = await mia.post(SUBSCRIPTIONS, { endpoint, keys }).expect(201);

    const { id } = first.body as { id: string };
    expect(first.get("Location")).toBe(`${SUBSCRIPTIONS}/${id}`);
    expect(again.body).toEqual(first.body);
    expect(Object.keys(first.body as object).toSorted()).toEqual([
      "createdAt",
      "id",
    ]);
  });

  it("belongs to who logged in last on it", async () => {
    const { id, endpoint } = await subscribe(mia);

    expect((await subscribe(tom, endpoint)).id).toBe(id);

    expect(await registeredOf(mia)).toEqual([]);
    expect(await registeredOf(tom)).toEqual(["WEB"]);
    expect(outcomeOf(await mia.delete(`${SUBSCRIPTIONS}/${id}`))).toBe(
      "404 PUSH_SUBSCRIPTION_NOT_FOUND",
    );
  });

  it("is one for a login, and a phone is another one", async () => {
    await subscribe(mia);
    const newest = await subscribe(mia);
    await addPhone(mia);

    expect(await registeredOf(mia)).toEqual(["ANDROID", "WEB"]);
    await mia.delete(`${SUBSCRIPTIONS}/${newest.id}`).expect(204);
    expect(await registeredOf(mia)).toEqual(["ANDROID"]);
  });

  it("works without an organization", async () => {
    const somebody = await test.people.person();

    await subscribe(somebody);

    expect(await registeredOf(somebody)).toEqual(["WEB"]);
  });
});

describe("a phone", () => {
  it("is deleted only by its person, and not as a browser", async () => {
    const { id } = await addPhone(mia, "IOS");

    expect(outcomeOf(await tom.delete(`/v1/push-devices/${id}`))).toBe(
      "404 PUSH_DEVICE_NOT_FOUND",
    );
    await mia.delete(`${SUBSCRIPTIONS}/${id}`).expect(404);
    await mia.delete(`/v1/push-devices/${id}`).expect(204);
    expect(await registeredOf(mia)).toEqual([]);
  });

  it.each([
    { token: "short", platform: "ANDROID" },
    { token: "long-enough-token", platform: "WEB" },
    { platform: "IOS" },
  ])("needs a token and a platform: %j", async (body) => {
    expect(outcomeOf(await mia.post("/v1/push-devices", body))).toBe(
      "400 VALIDATION_FAILED",
    );
  });
});

describe("with the real push services switched off", () => {
  let plain: TestApp;
  let owner: Member;
  beforeAll(async () => {
    plain = await startApp({ receives: false });
    owner = await plain.people.member("owner");
  });
  afterAll(async () => plain.app.close());

  it("says so", async () => {
    expect((await owner.get("/v1/push-settings").expect(200)).body).toEqual({
      webPushEnabled: false,
      phonePushEnabled: false,
    });
  });

  it.each([
    ["inside", "https://127.0.0.1/a"],
    ["the metadata of a cloud", "https://169.254.169.254/a"],
    ["another port", "https://push.example.com:8443/a"],
    ["no encryption", "http://push.example.com/a"],
  ])("refuses an address that leads to %s", async (_, endpoint) => {
    const { keys } = new TestBrowser();

    const answer = await owner.post(SUBSCRIPTIONS, { endpoint, keys });

    expect(answer.status).toBe(400);
    expect(answer.body).toMatchObject({ errors: [{ field: "endpoint" }] });
    expect(JSON.stringify(answer.body)).not.toContain("push.example");
  });

  it("refuses keys that no browser made", async () => {
    const answer = await owner.post(SUBSCRIPTIONS, {
      endpoint: "https://push.example.com/a",
      keys: { p256dh: "key", auth: "secret" },
    });

    expect(answer.body).toMatchObject({ errors: [{ field: "keys" }] });
  });
});

it("keeps only the hash in the index, and both keys of a browser", async () => {
  const { endpoint } = await subscribe(mia);

  const [row] = await ask<Record<string, string>>(
    "select * from chat.push_registrations where user_id = $1",
    [mia.id],
  );

  expect(row?.["address"]).toBe(endpoint);
  expect(row?.["address_hash"]).toMatch(/^[0-9a-f]{64}$/);
  expect(row?.["public_key"]).toHaveLength(87);
});
