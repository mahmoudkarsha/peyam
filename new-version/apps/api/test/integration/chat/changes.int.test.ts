import { randomUUID } from "node:crypto";
import { EventEmitter, once } from "node:events";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { ChangeList } from "@/contexts/chat/features/changes/application/change.service.js";
import { ForgetRemovals } from "@/contexts/chat/features/conversations/application/forget-removals.js";
import { MessageSending } from "@/contexts/chat/features/messages/application/message-sending.js";
import {
  readChangeCursor,
  writeChangeCursor,
} from "@/contexts/chat/shared/change-cursor.js";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import {
  add,
  changes,
  type ChatApp,
  cursorOf,
  direct,
  group,
  remove,
  startChat,
  write,
  writeAll,
} from "../../support/chat/chat.js";
import { asOwner } from "../../support/databases.js";
import { outcomeOf } from "../../support/organizations/members.js";
import type { Member } from "../../support/people.js";

const DAY_MS = 24 * 60 * 60_000;

let test: ChatApp;
let owner: Member;
let member: Member;
beforeAll(async () => {
  test = await startChat();
});
afterAll(async () => test.app.close());
beforeEach(async () => {
  owner = await test.people.member("owner");
  member = await test.people.member("member", owner);
});

const textsOf = ({ messages }: ChangeList) => messages.map(({ text }) => text);
/** All answers until there are no more. */
async function all(who: Member, from: string, limit: number) {
  const answers: ChangeList[] = [];
  let cursor = from;
  let hasMore = true;
  while (hasMore) {
    // oxlint-disable-next-line no-await-in-loop -- each goes on from the one before
    const answer = await changes(who, cursor, limit);
    answers.push(answer);
    ({ nextCursor: cursor, hasMore } = answer);
  }
  return answers;
}
/** Sends something in a transaction that stays open until `finish`. */
async function sendSlowly(who: Member, conversationId: string, text: string) {
  const steps = new EventEmitter();
  const isSent = once(steps, "sent");
  const mayEnd = once(steps, "end");
  const caller = {
    id: who.id,
    organizationId: who.organizationId,
    emailVerified: true,
    permissions: [],
  };
  const done = test.app.get(UnitOfWork).runFor(who.organizationId, async () => {
    await test.app.get(MessageSending).send(caller, conversationId, {
      clientMessageId: randomUUID(),
      type: "TEXT",
      text,
    });
    steps.emit("sent");
    await mayEnd;
  });
  await Promise.race([isSent, done]);
  return async () => {
    steps.emit("end");
    await done;
  };
}

describe("what changed since", () => {
  it("is every conversation and message as it is now, and nothing twice", async () => {
    const team = await group(owner, [member]);
    const quiet = await direct(owner, member);
    const [first] = await writeAll(owner, team.id, ["one", "two"]);
    const cursor = await cursorOf(member);
    await owner.patch(`/v1/messages/${first?.id ?? ""}`, { text: "1" });
    await write(owner, team.id, "three");

    const answer = await changes(member, cursor);

    expect(textsOf(answer)).toEqual(["1", "three"]);
    expect(answer.conversations).toEqual([
      expect.objectContaining({ id: team.id, unreadCount: 3 }),
    ]);
    expect(answer.removedConversationIds).toEqual([]);
    expect(answer.hasMore).toBe(false);
    expect(JSON.stringify(answer)).not.toContain(quiet.id);
    expect(await changes(member, answer.nextCursor)).toMatchObject({
      conversations: [],
      messages: [],
      removedConversationIds: [],
      hasMore: false,
    });
  });

  it("has a conversation when only a receipt or a role changed", async () => {
    const { id } = await group(owner, [member]);
    await write(owner, id, "Hi");
    const first = await cursorOf(owner);
    await member
      .put(`/v1/conversations/${id}/receipt`, { readNumber: 1 })
      .expect(200);

    const read = await changes(owner, first);

    expect(read.conversations).toMatchObject([{ id, readByAllNumber: 1 }]);
    await owner
      .patch(`/v1/conversations/${id}/members/${member.id}`, { role: "ADMIN" })
      .expect(200);
    expect(
      (await changes(member, read.nextCursor)).conversations,
    ).toMatchObject([{ id, myRole: "ADMIN" }]);
  });

  it("says what somebody is no longer in, unless they came back", async () => {
    const [left, deleted, back] = [
      await group(owner, [member]),
      await group(owner, [member]),
      await group(owner, [member]),
    ];
    const cursor = await cursorOf(member);
    await remove(owner, left.id, member).expect(204);
    await write(owner, left.id, "without you");
    await owner.delete(`/v1/conversations/${deleted.id}`).expect(204);
    await remove(owner, back.id, member).expect(204);
    await add(owner, back.id, [member]).expect(200);

    const answer = await changes(member, cursor);

    expect(answer.removedConversationIds).toEqual(
      [left.id, deleted.id].toSorted(),
    );
    expect(answer.conversations.map(({ id }) => id)).toEqual([back.id]);
    expect(answer.messages).toEqual([]);
  });
});

describe("the notes of who is no longer in a conversation", () => {
  it("are forgotten when no cursor can ask for them any more", async () => {
    const [old, fresh] = [
      await group(owner, [member]),
      await group(owner, [member]),
    ];
    const cursor = await cursorOf(member);
    await remove(owner, old.id, member).expect(204);
    await remove(owner, fresh.id, member).expect(204);
    await asOwner(
      owner.organizationId,
      "update chat.conversation_removals set created_at = now() - interval '9 days' where conversation_id = $1",
      [old.id],
    );

    await test.app.get(ForgetRemovals).run(owner.organizationId);

    expect((await changes(member, cursor)).removedConversationIds).toEqual([
      fresh.id,
    ]);
  });
});

describe("a long list of changes", () => {
  it("comes in parts, without a gap, also while more is written", async () => {
    const cursor = await cursorOf(member);
    const team = await group(owner, [member]);
    const two = await direct(owner, member);
    const gone = await group(owner, [member]);
    await writeAll(owner, team.id, ["1", "2", "3", "4", "5"]);
    await owner.delete(`/v1/conversations/${gone.id}`).expect(204);

    const first = await changes(member, cursor, 3);
    await write(owner, two.id, "6");
    const answers = [first, ...(await all(member, first.nextCursor, 3))];

    expect(first.hasMore).toBe(true);
    expect(answers.flatMap(textsOf)).toEqual(["1", "2", "3", "4", "5", "6"]);
    expect(
      answers.flatMap(({ removedConversationIds }) => removedConversationIds),
    ).toEqual([gone.id]);
    for (const { conversations, messages, removedConversationIds } of answers)
      expect(
        conversations.length + messages.length + removedConversationIds.length,
      ).toBeLessThanOrEqual(3);
  });
});

describe("what was being stored at the moment of the last request", () => {
  it("comes with the next one, although it began before", async () => {
    const [slow, fast] = [
      await group(owner, [member]),
      await group(owner, [member]),
    ];
    const cursor = await cursorOf(member);
    const finishFirst = await sendSlowly(owner, slow.id, "slow");
    await write(owner, fast.id, "fast");

    const during = await changes(member, cursor);
    const listed = await cursorOf(member);
    await finishFirst();
    const after = await changes(member, during.nextCursor);

    expect(textsOf(during)).toEqual(["fast"]);
    expect(textsOf(after)).toEqual(["slow"]);
    expect(after.conversations).toMatchObject([
      { id: slow.id, unreadCount: 1 },
    ]);
    expect(textsOf(await changes(member, listed))).toEqual(["slow"]);
  });

  it("isn't lost between the parts of one list", async () => {
    const [slow, fast] = [
      await group(owner, [member]),
      await group(owner, [member]),
    ];
    const cursor = await cursorOf(member);
    await writeAll(owner, fast.id, ["1", "2", "3"]);
    const finish = await sendSlowly(owner, slow.id, "slow");

    const first = await changes(member, cursor, 2);
    await finish();
    const rest = await all(member, first.nextCursor, 2);

    expect([first, ...rest].flatMap(textsOf)).toEqual(["1", "2", "3", "slow"]);
  });
});

describe("a cursor", () => {
  const ask = async (cursor: string) =>
    outcomeOf(await member.get(`/v1/changes?cursor=${cursor}`));

  it("counts for 7 days", async () => {
    const cursor = readChangeCursor(await cursorOf(member));
    const aged = (days: number) =>
      writeChangeCursor({
        ...cursor,
        issuedAt: new Date(Date.now() - days * DAY_MS),
      });

    expect(await ask(aged(6.9))).toMatch(/^200/);
    expect(await ask(aged(7.1))).toBe("410 CHANGES_CURSOR_EXPIRED");
  });

  it("isn't for another database, such as a new one with a backup in it", async () => {
    const cursor = readChangeCursor(await cursorOf(member));
    const ofOther = { ...cursor, database: cursor.database + 1n };

    expect(cursor.database).toBeGreaterThan(0n);
    expect(await ask(writeChangeCursor(cursor))).toMatch(/^200/);
    expect(await ask(writeChangeCursor(ofOther))).toBe(
      "410 CHANGES_CURSOR_EXPIRED",
    );
  });

  it("is refused when nobody here wrote it", async () => {
    const outcomes = [
      await ask("nonsense"),
      await ask("a.1.1-0.1-0.x"),
      await ask("k.1.0-0"),
      outcomeOf(await member.get("/v1/changes")),
    ];

    expect(outcomes).toEqual(outcomes.map(() => "400 VALIDATION_FAILED"));
  });
});
