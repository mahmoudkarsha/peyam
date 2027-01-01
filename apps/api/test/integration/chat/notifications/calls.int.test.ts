import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, expect, it } from "vitest";
import {
  CallNotifications,
  type RingJob,
} from "@/contexts/chat/features/notifications/application/call-notifications.js";
import { CallNotifications as Exported } from "@/contexts/chat/index.js";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { group } from "../../../support/chat/chat.js";
import { ask } from "../../../support/operations/console.js";
import type { Member } from "../../../support/people.js";
import {
  addPhone,
  type PushApp,
  startPushApp,
  subscribe,
} from "../../../support/push/push-app.js";

let test: PushApp;
let mia: Member;
let tom: Member;
let calls: CallNotifications;
let organizationId: string;
let callId: string;
let conversationId: string;
beforeAll(async () => {
  test = await startPushApp();
  calls = test.app.get(Exported);
});
afterAll(async () => test.app.close());
beforeEach(async () => {
  mia = await test.people.member("owner");
  tom = await test.people.member("member", mia);
  ({ organizationId } = mia);
  callId = randomUUID();
  conversationId = (await group(mia, [tom])).id;
  await subscribe(tom);
  await addPhone(tom, "IOS");
  await addPhone(mia);
  test.push.takeOf();
});

const callOf = () => ({
  callId,
  conversationId,
  callerUserId: mia.id,
  route: "MEDIA_SERVER" as const,
  video: true,
  recorded: true,
});
/** The newest job about the call. */
async function jobOf<Data>(): Promise<Data> {
  const [row] = await ask<{ payload: Data }>(
    "select payload from outbox where subject = $1 order by created_at desc, id desc limit 1",
    [callId],
  );
  if (row === undefined) throw new Error("no job");
  return row.payload;
}

it("lets only phones ring, also of who is online, and only of who is still there", async () => {
  const out = await test.people.member("member", mia);
  await addPhone(out);
  test.presence.online.add(tom.id);
  await test.app
    .get(UnitOfWork)
    .runFor(organizationId, async () =>
      calls.ring(organizationId, callOf(), [tom.id, out.id]),
    );
  const job = await jobOf<RingJob>();
  expect(JSON.stringify(job)).not.toContain("Mia Test");

  await calls.sendRinging(organizationId, callId, job);

  const sent = test.push.takeOf(tom, out);
  expect(sent.map(({ to }) => [to.userId, to.platform])).toEqual([
    [tom.id, "IOS"],
  ]);
  expect(sent[0]?.notice).toMatchObject({
    data: { type: "CALL_RINGING", ...withoutCaller(), callerName: "Mia Test" },
    tag: `call-${callId}`,
    isUrgent: true,
    shownOnIphone: { title: "Mia Test", body: "📞 Call" },
  });
  expect(sent[0]?.notice).not.toHaveProperty("shown");
});

const withoutCaller = () => {
  const { callerUserId: _, ...call } = callOf();
  return { ...call, organizationId };
};

it("doesn't ring for a call that began too long ago, and tries again after seconds", async () => {
  await calls.ring(organizationId, callOf(), [tom.id]);
  const job = await jobOf<RingJob>();
  test.push.outcomes.clear();

  await calls.sendRinging(organizationId, callId, {
    ...job,
    until: new Date().toISOString(),
  });
  expect(test.push.takeOf(tom)).toEqual([]);

  const phone = await addPhone(tom);
  test.push.outcomes.set(phone.token, "LATER");
  await calls.sendRinging(organizationId, callId, job);

  expect(await jobOf<RingJob>()).toMatchObject({
    only: [phone.id],
    tried: 1,
    until: job.until,
  });
});

it("stops the phones", async () => {
  await calls.stopRinging(organizationId, callId, [tom.id]);

  await calls.sendStop(organizationId, callId, await jobOf());

  expect(test.push.takeOf(tom).map(({ notice }) => notice.data)).toEqual([
    { type: "CALL_ENDED", callId },
  ]);
});

it("tells of a call that began only who is offline, without the caller", async () => {
  const zoe = await test.people.member("member", mia);
  await addPhone(zoe);
  await mia
    .post(`/v1/conversations/${conversationId}/members`, { userIds: [zoe.id] })
    .expect(200);
  test.presence.online.add(zoe.id);
  await calls.tellStarted(organizationId, callOf());

  await calls.sendStarted(organizationId, callId, await jobOf());

  const sent = test.push.takeOf(mia, tom, zoe);
  expect(sent.map(({ to }) => to.platform)).toEqual(["WEB", "IOS"]);
  expect(sent[0]?.notice).toMatchObject({
    data: { type: "CALL_STARTED", organizationId, conversationId, callId },
    shown: { title: "Team", body: "📞 Mia Test" },
    isUrgent: false,
  });
});
