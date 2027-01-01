import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { ChatExport } from "@/contexts/chat/features/export/index.js";
import {
  CallMessages,
  MessageNotices,
} from "@/contexts/chat/features/messages/index.js";
import type { MessageCall } from "@/contexts/chat/shared/message.js";
import {
  type ChatApp,
  direct,
  group,
  history,
  seen,
  startChat,
  write,
  writeAll,
} from "../../support/chat/chat.js";
import { asOwner } from "../../support/databases.js";
import type { Member } from "../../support/people.js";

let test: ChatApp;
let owner: Member;
let member: Member;
let organizationId: string;
beforeAll(async () => {
  test = await startChat();
});
afterAll(async () => test.app.close());
beforeEach(async () => {
  owner = await test.people.member("owner");
  member = await test.people.member("member", owner);
  ({ organizationId } = owner);
});

describe("a call", () => {
  const callOf = (): MessageCall => ({
    callId: randomUUID(),
    video: false,
    outcome: "COMPLETED",
    durationSeconds: 65,
    recorded: false,
  });

  it("is a message once, and leaves unread what the caller hasn't seen", async () => {
    const calls = test.app.get(CallMessages);
    const { id } = await direct(owner, member);
    await write(member, id, "call me");
    test.live.forget();
    const call = callOf();
    const ended = {
      organizationId,
      conversationId: id,
      callerUserId: owner.id,
      call,
    };

    await calls.write(ended);
    await calls.write(ended);

    expect((await history(member, id)).items[1]).toMatchObject({
      type: "CALL",
      number: 2,
      call,
      sender: { userId: owner.id },
    });
    expect(test.live.typesOf(member.id)).toEqual(["MESSAGE_CREATED"]);
    expect((await seen(owner, id)).unreadCount).toBe(2);
    const events = await asOwner(
      organizationId,
      "select id from outbox where payload::text like '%' || $1 || '%' and payload::text like '%messageId%'",
      [id],
    );
    expect(events).toHaveLength(1);
  });

  it("says later that it was recorded, once", async () => {
    const calls = test.app.get(CallMessages);
    const { id } = await direct(owner, member);
    const call = callOf();
    await calls.write({
      organizationId,
      conversationId: id,
      callerUserId: owner.id,
      call,
    });
    test.live.forget();

    await calls.markRecorded(organizationId, call.callId);
    await calls.markRecorded(organizationId, call.callId);
    await calls.markRecorded(organizationId, randomUUID());

    expect(test.live.takeOf(member.id)).toMatchObject([
      {
        type: "MESSAGE_CHANGED",
        body: { message: { call: { recorded: true } } },
      },
    ]);
  });
});

describe("a notification", () => {
  it("says who wrote what where, in short, and who is to be told", async () => {
    const notices = test.app.get(MessageNotices);
    const reader = await test.people.member("member", owner);
    const { id } = await group(owner, [member, reader]);
    const message = await write(owner, id, "👋".repeat(200));
    await reader
      .put(`/v1/conversations/${id}/receipt`, { readNumber: 1 })
      .expect(200);

    const notice = await notices.of(organizationId, message.id);
    const told: string[] = [];
    let after: string | undefined;
    do {
      // oxlint-disable-next-line no-await-in-loop -- part by part
      const part = await notices.recipients(organizationId, message.id, {
        ...(after !== undefined && { after }),
        limit: 1,
      });
      told.push(...part.userIds);
      after = part.next;
    } while (after !== undefined);

    expect(notice).toEqual({
      conversationId: id,
      conversationType: "GROUP",
      conversationName: "Team",
      sender: { userId: owner.id, name: "Mia Test" },
      type: "TEXT",
      text: "👋".repeat(140),
    });
    expect(told).toEqual([member.id]);
    await owner.delete(`/v1/messages/${message.id}`).expect(204);
    expect(await notices.of(organizationId, message.id)).toBeUndefined();
  });
});

describe("an export", () => {
  it("has every conversation and message of the organization, part by part, and of no other", async () => {
    const chat = test.app.get(ChatExport);
    const stranger = await test.people.member("owner");
    await write(stranger, (await group(stranger, [])).id, "theirs");
    const two = await direct(owner, member);
    const team = await group(owner, []);
    await writeAll(owner, two.id, ["1", "2"]);
    await write(owner, team.id, "3");

    const conversations = [
      ...(await chat.conversations(organizationId, 1)),
      ...(await chat.conversations(organizationId, 5, two.id)),
    ];
    const first = await chat.messages(organizationId, 2);
    const rest = await chat.messages(organizationId, 5, first.at(-1)?.id);

    expect(conversations.map(({ id }) => id)).toEqual([two.id, team.id]);
    expect(conversations[0]?.members.map(({ userId }) => userId)).toEqual(
      [owner.id, member.id].toSorted(),
    );
    expect([...first, ...rest].map(({ text }) => text)).toEqual([
      "1",
      "2",
      "3",
    ]);
  });
});
