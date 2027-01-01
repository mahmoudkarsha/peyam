import { afterAll, beforeAll, beforeEach, expect, it } from "vitest";
import { ServerSettings } from "@/contexts/organizations/features/organization-settings/application/ports/server-settings.js";
import { EverythingOn } from "../../support/calls/call-sockets.js";
import { CallWorld } from "../../support/calls/call-world.js";
import { group } from "../../support/chat/chat.js";
import type { Member } from "../../support/people.js";
import {
  addPhone,
  type PushApp,
  startPushApp,
  subscribe,
} from "../../support/push/push-app.js";

/* From the call to the phone, with the jobs between them. Only the media server and the push services are stand-ins. */

/** The jobs go through the outbox and the queue. */
const SOON = { timeout: 10_000 };

let test: PushApp;
let mia: Member;
let tom: Member;
beforeAll(async () => {
  test = await startPushApp({
    receives: true,
    fakes: [
      ...new CallWorld().servers(),
      { of: ServerSettings, value: new EverythingOn() },
    ],
  });
});
afterAll(async () => test.app.close());
beforeEach(async () => {
  mia = await test.people.member("owner");
  tom = await test.people.member("member", mia);
  await Promise.all([addPhone(mia), addPhone(tom), subscribe(tom)]);
  test.push.takeOf();
});

const call = async (conversationId: string): Promise<string> => {
  const answer = await mia
    .post("/v1/calls", { conversationId, video: false })
    .expect(201);
  return (answer.body as { callId: string }).callId;
};
const arrived = (who: Member) =>
  test.push.sent
    .filter(({ to }) => to.userId === who.id)
    .map(({ to, notice }) => `${to.platform} ${notice.data.type}`);

it("lets the phone of who is called ring, and ends it when they refuse", async () => {
  const stranger = await test.people.member("owner");
  await addPhone(stranger);
  const { id } = await group(mia, [tom]);

  const callId = await call(id);

  await expect.poll(() => arrived(tom), SOON).toEqual(["ANDROID CALL_RINGING"]);
  expect(test.push.sent[0]?.notice).toMatchObject({
    data: {
      callId,
      conversationId: id,
      organizationId: mia.organizationId,
      callerName: "Mia Test",
      recorded: false,
    },
    isUrgent: true,
  });

  await tom.post(`/v1/calls/${callId}/reject`).expect(204);

  await expect
    .poll(() => arrived(tom), SOON)
    .toEqual(["ANDROID CALL_RINGING", "ANDROID CALL_ENDED"]);
  expect(arrived(mia)).toEqual([]);
  expect(arrived(stranger)).toEqual([]);
});

it("only tells of a call in a large group, and lets nothing ring", async () => {
  const others = await Promise.all(
    Array.from({ length: 15 }, async () => test.people.member("member", mia)),
  );
  const { id } = await group(mia, [tom, ...others]);

  await call(id);

  await expect
    .poll(() => arrived(tom).sort(), SOON)
    .toEqual(["ANDROID CALL_STARTED", "WEB CALL_STARTED"]);
  expect(arrived(mia)).toEqual([]);
});
