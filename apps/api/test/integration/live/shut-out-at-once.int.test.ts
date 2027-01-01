import { afterAll, beforeAll, expect, it } from "vitest";
import { LiveTimes } from "@/shared/live/live-times.js";
import { connect } from "../../support/live/live-client.js";
import { type LiveApp, startLiveApp } from "../../support/live/live-app.js";
import { secondDeviceOf } from "../../support/live/second-device.js";
import { outcomeOf } from "../../support/organizations/members.js";

/* No job runs here, and the check of every minute is too late to help: whoever is out was put out by the request itself. */

let test: LiveApp;
beforeAll(async () => {
  test = await startLiveApp(
    Object.assign(new LiveTimes(), { checkMs: 10 * 60_000 }),
    [],
    false,
  );
});
afterAll(async () => test.app.close());

it("ends the connections and the requests of somebody who is removed, and of nobody else", async () => {
  const owner = await test.people.member("owner");
  const tom = await test.people.member("member", owner);
  const [hers, his] = [
    await connect(test.address, owner),
    await connect(test.address, tom),
  ];

  await owner.delete(`/v1/members/${tom.id}`).expect(204);

  for (const path of ["/v1/conversations", "/v1/calls", "/v1/changes"])
    // oxlint-disable-next-line no-await-in-loop -- one after the other
    expect(outcomeOf(await tom.get(path))).toBe("403 NO_ORGANIZATION");
  expect(outcomeOf(await tom.post("/v1/live-tickets"))).toBe(
    "403 NO_ORGANIZATION",
  );
  expect(await his.ended()).toEqual({ reason: "MEMBERSHIP_ENDED" });
  expect(hers.of("ENDED")).toEqual([]);
  hers.leave();
});

it("does the same for somebody who leaves", async () => {
  const owner = await test.people.member("owner");
  const tom = await test.people.member("member", owner);
  const his = await connect(test.address, tom);

  await tom.post(`/v1/organizations/${tom.organizationId}/leave`).expect(204);

  expect(await his.ended()).toEqual({ reason: "MEMBERSHIP_ENDED" });
});

it("tells a device that another one came in, where one is allowed", async () => {
  const mia = await test.people.member("owner");
  await mia
    .patch("/v1/organization-settings", { singleDevice: true })
    .expect(200);
  const here = await connect(test.address, mia);

  const there = await connect(test.address, await secondDeviceOf(test, mia));

  expect(await here.ended()).toEqual({ reason: "SIGNED_IN_ELSEWHERE" });
  expect(there.of("ENDED")).toEqual([]);
  there.leave();
});
