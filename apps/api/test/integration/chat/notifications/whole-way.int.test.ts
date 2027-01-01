import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { ServerSettings } from "@/contexts/organizations/features/organization-settings/application/ports/server-settings.js";
import { direct, write } from "../../../support/chat/chat.js";
import { ask } from "../../../support/operations/console.js";
import type { Member } from "../../../support/people.js";
import {
  addPhone,
  type PushApp,
  startPushApp,
  subscribe,
} from "../../../support/push/push-app.js";

/** The way goes through the outbox and a job. */
const SOON = { timeout: 10_000 };

let test: PushApp;
let mia: Member;
let tom: Member;
beforeAll(async () => {
  test = await startPushApp({ receives: true });
  mia = await test.people.member("owner");
  tom = await test.people.member("member", mia);
});
afterAll(async () => test.app.close());

it("tells somebody offline of a message, and somebody online nothing", async () => {
  const zoe = await test.people.member("member", mia);
  test.presence.online.add(zoe.id);
  await Promise.all([subscribe(tom), subscribe(zoe)]);
  const withZoe = await direct(mia, zoe);
  const withTom = await direct(mia, tom);

  await write(mia, withZoe.id, "Hello Zoe");
  await write(mia, withTom.id, "Hello Tom");

  await expect.poll(() => test.push.sent.length, SOON).toBe(1);
  expect(test.push.takeOf(tom)).toMatchObject([
    { notice: { shown: { title: "Mia Test", body: "Hello Tom" } } },
  ]);
});

it("tells every member that recording was switched on, also who is online", async () => {
  await ask("update organizations set name = 'A $& B' where id = $1", [
    mia.organizationId,
  ]);
  await tom.patch("/v1/me", { locale: "tr" }).expect(200);
  await addPhone(tom);
  test.presence.online.add(tom.id);
  test.push.takeOf();

  vi.spyOn(test.app.get(ServerSettings), "abilities").mockReturnValue({
    groupCallsAvailable: true,
    recordingAvailable: true,
    maxUploadSizeBytes: 100 * 1024 * 1024,
  });
  await mia
    .patch("/v1/organization-settings", { recordingEnabled: true })
    .expect(200);

  // The browser and the phone of Tom, and the browser of Zoe.
  await expect.poll(() => test.push.sent.length, SOON).toBe(3);
  const sent = test.push.takeOf(tom);
  expect(sent[0]?.notice).toMatchObject({
    data: {
      type: "RECORDING_NOTICE_CHANGED",
      organizationId: mia.organizationId,
      recordingEnabled: true,
    },
    shown: {
      title: "Example Chat",
      body: '"A $& B" kuruluşundaki aramalar artık kaydediliyor. Kayıtları yalnızca kuruluşun sahipleri açabilir.',
    },
  });
});
