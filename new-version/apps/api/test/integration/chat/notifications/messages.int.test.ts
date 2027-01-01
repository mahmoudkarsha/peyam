import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  MessageNotifications,
  NOTIFY_OF_MESSAGE,
} from "@/contexts/chat/features/notifications/application/message-notifications.js";
import type { Part } from "@/contexts/chat/features/notifications/application/notice-jobs.js";
import { direct, group, post, write } from "../../../support/chat/chat.js";
import { logged } from "../../../support/logged.js";
import { ask } from "../../../support/operations/console.js";
import type { Member } from "../../../support/people.js";
import {
  addPhone,
  type PushApp,
  registeredOf,
  startPushApp,
  subscribe,
} from "../../../support/push/push-app.js";

let test: PushApp;
let mia: Member;
let tom: Member;
let organizationId: string;
beforeAll(async () => {
  test = await startPushApp();
});
afterAll(async () => test.app.close());
beforeEach(async () => {
  mia = await test.people.member("owner");
  tom = await test.people.member("member", mia);
  ({ organizationId } = mia);
  test.push.takeOf();
});

const inAnHour = () => new Date(Date.now() + 3_600_000).toISOString();
/** Does the job of a message. */
const send = async (messageId: string, data: Partial<Part> = {}) =>
  test.app
    .get(MessageNotifications)
    .send(organizationId, messageId, { until: inAnHour(), ...data });
/** The jobs of a message that wait, without what every message has. */
const jobsOf = async (messageId: string) =>
  ask<{ payload: Part; try_at: Date }>(
    "select payload, try_at from outbox where subject = $1 and type = $2 order by created_at",
    [messageId, `api.${NOTIFY_OF_MESSAGE}`],
  );

describe("who is told", () => {
  it("is everybody in the conversation who is offline, on each device, but not the writer", async () => {
    const zoe = await test.people.member("member", mia);
    await Promise.all([subscribe(mia), subscribe(tom), subscribe(zoe)]);
    await addPhone(tom);
    test.presence.online.add(zoe.id);
    const { id } = await group(mia, [tom, zoe]);
    const message = await write(mia, id, "Hello");

    await send(message.id);

    const sent = test.push.takeOf(mia, tom, zoe);
    expect(sent.map(({ to }) => [to.userId, to.platform])).toEqual([
      [tom.id, "WEB"],
      [tom.id, "ANDROID"],
    ]);
    expect(sent[0]?.notice).toMatchObject({
      data: {
        type: "MESSAGE_CREATED",
        organizationId,
        conversationId: id,
        messageId: message.id,
      },
      shown: { title: "Team: Mia Test", body: "Hello" },
    });
  });

  it("is nobody who was taken out, or came after the message", async () => {
    const [late, out] = [
      await test.people.member("member", mia),
      await test.people.member("member", mia),
    ];
    await Promise.all([subscribe(tom), subscribe(late), subscribe(out)]);
    const { id } = await group(mia, [tom, out]);
    const message = await write(mia, id, "Hello");
    await mia
      .post(`/v1/conversations/${id}/members`, { userIds: [late.id] })
      .expect(200);
    await mia.delete(`/v1/conversations/${id}/members/${out.id}`).expect(204);

    await send(message.id);

    const told = test.push.takeOf(tom, late, out).map(({ to }) => to.userId);
    expect(told).toEqual([tom.id]);
  });

  it("is nobody after it was read or deleted, or when it is too late", async () => {
    await subscribe(tom);
    const { id } = await direct(mia, tom);
    const [read, deleted, old] = [
      await write(mia, id, "one"),
      await write(mia, id, "two"),
      await write(mia, id, "three"),
    ];
    await tom
      .put(`/v1/conversations/${id}/receipt`, { readNumber: 1 })
      .expect(200);
    await mia.delete(`/v1/messages/${deleted.id}`).expect(204);

    await send(read.id);
    await send(deleted.id);
    await send(old.id, { until: new Date().toISOString() });

    expect(test.push.takeOf(tom)).toEqual([]);
  });

  it("is never somebody of another organization, whatever they are in", async () => {
    const stranger = await test.people.member("owner");
    await subscribe(stranger);
    const { id } = await direct(mia, tom);
    const message = await write(mia, id, "Hello");

    await test.app
      .get(MessageNotifications)
      .send(stranger.organizationId, message.id, { until: inAnHour() });

    expect(test.push.sent).toEqual([]);
  });
});

describe("what it says", () => {
  it("is in the language of each person, and has the writer as the title", async () => {
    await subscribe(tom);
    await tom.patch("/v1/me", { locale: "ar" }).expect(200);
    const { id } = await direct(mia, tom);
    const file = test.files.add(mia.id);
    const voice = test.files.add(mia.id);
    const sent = [
      await post(mia, id, { type: "LIKE" }).expect(201),
      await post(mia, id, { type: "FILE", fileId: file.id }).expect(201),
      await post(mia, id, { type: "VOICE", fileId: voice.id }).expect(201),
    ].map(({ body }) => (body as { id: string }).id);

    for (const messageId of sent)
      // oxlint-disable-next-line no-await-in-loop -- in their order
      await send(messageId);

    expect(test.push.takeOf(tom).map(({ notice }) => notice.shown)).toEqual([
      { title: "Mia Test", body: "👍" },
      { title: "Mia Test", body: "📎 plan.pdf" },
      { title: "Mia Test", body: "📎 رسالة صوتية" },
    ]);
  });
});

describe("when a push service fails", () => {
  it("forgets what is gone, and tries the others again, two times more", async () => {
    const gone = await subscribe(tom);
    const phone = await addPhone(tom);
    test.push.outcomes.set(gone.endpoint, "GONE");
    test.push.outcomes.set(phone.token, "LATER");
    const { id } = await direct(mia, tom);
    const message = await write(mia, id, "Hello");

    await send(message.id);

    expect(await registeredOf(tom)).toEqual(["ANDROID"]);
    const [again, ...more] = await jobsOf(message.id);
    expect(more).toEqual([]);
    expect(again?.payload).toMatchObject({ only: [phone.id], tried: 1 });
    expect(again?.try_at.getTime()).toBeGreaterThan(Date.now());

    await send(message.id, { only: [phone.id], tried: 2 });
    expect(await jobsOf(message.id)).toHaveLength(1);
  });

  it("does nothing more after it was refused", async () => {
    const phone = await addPhone(tom);
    test.push.outcomes.set(phone.token, "REFUSED");
    const { id } = await direct(mia, tom);
    const message = await write(mia, id, "Hello");

    await send(message.id);

    expect(await registeredOf(tom)).toEqual(["ANDROID"]);
    expect(await jobsOf(message.id)).toEqual([]);
  });
});

it("keeps texts, names and addresses out of the jobs and the log", async () => {
  const { endpoint } = await subscribe(tom);
  const phone = await addPhone(tom);
  test.push.outcomes.set(phone.token, "LATER");
  test.push.outcomes.set(endpoint, "LATER");
  const { id } = await direct(mia, tom);

  const lines = await logged(async () => {
    const message = await write(mia, id, "a secret plan");
    await send(message.id);
  });

  const rows = await ask("select * from outbox where organization_id = $1", [
    organizationId,
  ]);
  for (const text of [lines, JSON.stringify(rows)]) {
    expect(text).not.toContain("a secret plan");
    expect(text).not.toContain("Mia Test");
    expect(text).not.toContain(endpoint);
    expect(text).not.toContain(phone.token);
  }
  expect(JSON.stringify(rows)).toContain(phone.id);
});
