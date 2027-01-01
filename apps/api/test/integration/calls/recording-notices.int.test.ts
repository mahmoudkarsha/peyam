import { afterAll, beforeAll, expect, it } from "vitest";
import { ServerSettings } from "@/contexts/organizations/features/organization-settings/application/ports/server-settings.js";
import { CallClients } from "@/contexts/calls/features/neighbours/application/ports/call-clients.js";
import { RecordingNotices } from "@/contexts/calls/features/recordings/application/recording-notices.service.js";
import { startApp, type TestApp } from "../../support/app.js";
import {
  FakeClients,
  FakeConversations,
} from "../../support/calls/fake-neighbours.js";
import type { Member } from "../../support/people.js";

/** With the real settings of an organization, whose change is what everybody is told. */
const clients = new FakeClients(new FakeConversations());
const abilities = {
  groupCallsAvailable: true,
  recordingAvailable: true,
  maxUploadSizeBytes: 1024,
};
let test: TestApp;
beforeAll(async () => {
  test = await startApp({
    fakes: [
      { of: CallClients, value: clients },
      { of: ServerSettings, value: { abilities: () => abilities } },
    ],
  });
});
afterAll(async () => test.app.close());

const switchTo = async ({ patch }: Member, recordingEnabled: boolean) => {
  const { body } = (await patch("/v1/organization-settings", {
    recordingEnabled,
  }).expect(200)) as { body: { recordingChangedAt: string } };
  return body.recordingChangedAt;
};
/** An email goes through three jobs, one after the other. */
const SOON = { timeout: 10_000 };
const mailsTo = ({ email }: Member) =>
  test.emails.sent.filter(({ to }) => to === email);

it(
  "writes to everybody in the organization and to nobody else, and tells who is connected",
  { timeout: 30_000 },
  async () => {
    const owner = await test.people.member("owner");
    const colleague = await test.people.member("member", owner);
    const stranger = await test.people.member("owner");
    const changedAt = await switchTo(owner, true);

    await expect.poll(() => mailsTo(colleague).length, SOON).toBe(1);
    await expect.poll(() => mailsTo(owner).length, SOON).toBe(1);
    expect(mailsTo(stranger)).toEqual([]);
    expect(clients.last(colleague.id, "RECORDING_NOTICE_CHANGED")).toEqual({
      notice: { status: "PENDING", recordingEnabled: true, changedAt },
    });

    await switchTo(owner, false);
    await expect.poll(() => mailsTo(colleague).length, SOON).toBe(2);
    const [on, off] = mailsTo(colleague);
    expect(on?.subject).not.toBe(off?.subject);
  },
);

it("writes nothing about a change that was overtaken, or to somebody who left", async () => {
  const owner = await test.people.member("owner");
  const stranger = await test.people.member("owner");
  const changedAt = await switchTo(owner, true);
  const job = { recordingEnabled: true, changedAt, userId: owner.id };
  const notices = test.app.get(RecordingNotices);
  const readerOf = async (more: object = {}) =>
    notices.readerOf(owner.organizationId, { ...job, ...more });

  expect(await readerOf()).toMatchObject({ email: owner.email });
  expect(await readerOf({ userId: stranger.id })).toBeUndefined();
  await switchTo(owner, false);
  expect(await readerOf()).toBeUndefined();
});
