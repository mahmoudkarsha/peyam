import { afterAll, beforeAll, expect, it } from "vitest";
import { ServerSettings } from "@/contexts/organizations/features/organization-settings/application/ports/server-settings.js";
import { PlanAllowsLess } from "@/contexts/organizations/shared/integration-events.js";
import { EventPublisher } from "@/shared/events/event-publisher.js";
import { connect } from "../../support/live/live-client.js";
import { type LiveApp, startLiveApp } from "../../support/live/live-app.js";
import { agree } from "../../support/organizations/subscriptions.js";

const SETTINGS = "/v1/organization-settings";
const abilities = {
  groupCallsAvailable: true,
  recordingAvailable: true,
  maxUploadSizeBytes: 100 * 1024 * 1024,
};

let test: LiveApp;
beforeAll(async () => {
  test = await startLiveApp(undefined, [
    { of: ServerSettings, value: { abilities: () => abilities } },
  ]);
});
afterAll(async () => test.app.close());

it("sends everybody in the organization its settings as they are now, and nobody else", async () => {
  const owner = await test.people.member("owner");
  const tom = await test.people.member("member", owner);
  const [his, others] = [
    await connect(test.address, tom),
    await connect(test.address, await test.people.member("owner")),
  ];

  await owner.patch(SETTINGS, { callsEnabled: false }).expect(200);

  const [told] = await his.hears("ORGANIZATION_SETTINGS_CHANGED");
  const answer = await tom.get(SETTINGS).expect(200);
  expect(told).toEqual({ settings: answer.body as object });
  expect(told).toMatchObject({ settings: { callsEnabled: false } });
  expect(others.of("ORGANIZATION_SETTINGS_CHANGED")).toEqual([]);
  his.leave();
  others.leave();
});

it("sends them too when the plan switches recording off", async () => {
  const owner = await test.people.member("owner");
  const { organizationId } = owner;
  await owner.patch(SETTINGS, { recordingEnabled: true }).expect(200);
  const hers = await connect(test.address, owner);
  await agree(organizationId, { recording: false });

  await test.app
    .get(EventPublisher)
    .publish([new PlanAllowsLess(organizationId, new Date().toISOString())]);

  await expect
    .poll(() => hers.of("ORGANIZATION_SETTINGS_CHANGED").at(-1))
    .toMatchObject({
      settings: { recordingEnabled: false, recordingAvailable: false },
    });
  hers.leave();
});
