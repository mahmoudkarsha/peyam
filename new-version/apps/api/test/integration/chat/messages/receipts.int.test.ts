import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { AttentionService } from "@/contexts/chat/features/messages/application/attention.service.js";
import { ConversationNotFoundError } from "@/contexts/chat/features/conversations/index.js";
import type { MemberCaller } from "@/shared/authentication/caller.js";
import {
  type ChatApp,
  direct,
  group,
  seen,
  startChat,
  writeAll,
} from "../../../support/chat/chat.js";
import { outcomeOf } from "../../../support/organizations/members.js";
import type { Member } from "../../../support/people.js";

let test: ChatApp;
let owner: Member;
let first: Member;
let second: Member;
let id: string;
beforeAll(async () => {
  test = await startChat();
});
afterAll(async () => test.app.close());
beforeEach(async () => {
  owner = await test.people.member("owner");
  first = await test.people.member("member", owner);
  second = await test.people.member("member", owner);
  ({ id } = await group(owner, [first, second]));
  await writeAll(owner, id, ["1", "2", "3"]);
  test.live.forget();
});

const receipt = (who: Member, values: object) =>
  who.put(`/v1/conversations/${id}/receipt`, values);

describe("a receipt", () => {
  it("says how far somebody is, and each hears what all others have", async () => {
    await receipt(second, { deliveredNumber: 1 }).expect(200);
    test.live.forget();

    const answer = await receipt(first, { deliveredNumber: 3, readNumber: 2 });

    const numbers = {
      conversationId: id,
      userId: first.id,
      deliveredNumber: 3,
      readNumber: 2,
    };
    const told = (who: Member) => test.live.takeOf(who.id)[0]?.body;
    const receiptOfFirst = answer.body as object;
    expect(receiptOfFirst).toEqual({
      ...numbers,
      deliveredToAllNumber: 1,
      readByAllNumber: 0,
    });
    expect(told(first)).toEqual({ receipt: receiptOfFirst });
    expect(told(owner)).toEqual({ receipt: receiptOfFirst });
    expect(told(second)).toEqual({
      receipt: { ...numbers, deliveredToAllNumber: 3, readByAllNumber: 2 },
    });
    expect(await seen(second, id)).toMatchObject({
      deliveredToAllNumber: 3,
      readByAllNumber: 2,
    });
  });

  it("only goes up, and never past the last message", async () => {
    await receipt(first, { readNumber: 2 }).expect(200);
    test.live.forget();

    const lower = await receipt(first, { deliveredNumber: 1, readNumber: 1 });

    expect(lower.body).toMatchObject({ deliveredNumber: 2, readNumber: 2 });
    expect(test.live.takeOf(owner.id)).toEqual([]);
    const higher = await receipt(first, { readNumber: 99 });
    expect(higher.body).toMatchObject({ deliveredNumber: 3, readNumber: 3 });
    expect((await seen(first, id)).unreadCount).toBe(0);
  });

  it("needs at least one number", async () => {
    expect(outcomeOf(await receipt(first, {}))).toBe("400 VALIDATION_FAILED");
    expect(outcomeOf(await receipt(first, { readNumber: -1 }))).toBe(
      "400 VALIDATION_FAILED",
    );
  });
});

describe("what lasts only for a moment", () => {
  const callerOf = (who: Member): MemberCaller => ({
    id: who.id,
    organizationId: who.organizationId,
    emailVerified: true,
    permissions: [],
  });
  const attention = () => test.app.get(AttentionService);

  it("is seen by the others while somebody writes", async () => {
    await attention().typing(callerOf(first), id, true);
    await attention().typing(callerOf(first), id, false);

    const person = { userId: first.id, name: "Mia Test" };
    expect(test.live.takeOf(owner.id)).toEqual(
      [true, false].map((typing) => ({
        type: "TYPING_CHANGED",
        body: { conversationId: id, person, typing },
      })),
    );
    expect(test.live.takeOf(first.id)).toEqual([]);
  });

  it("isn't told of somebody who can't write in a channel", async () => {
    const channel = await group(owner, [first], "CHANNEL");
    test.live.forget();

    await attention().typing(callerOf(first), channel.id, true);
    await attention().typing(callerOf(owner), channel.id, true);

    expect(test.live.takeOf(owner.id)).toEqual([]);
    expect(test.live.typesOf(first.id)).toEqual(["TYPING_CHANGED"]);
  });

  it("asks the other person of a direct conversation for attention, and nobody in a group", async () => {
    const two = await direct(owner, first);
    test.live.forget();

    await attention().poke(callerOf(owner), id);
    expect(test.live.takeOf(first.id)).toEqual([]);
    await attention().poke(callerOf(owner), two.id);

    expect(test.live.takeOf(first.id)).toMatchObject([
      { type: "POKED", body: { person: { userId: owner.id } } },
    ]);
    expect(test.live.takeOf(owner.id)).toEqual([]);
  });

  it("is refused for somebody who isn't in it", async () => {
    const outside = callerOf(await test.people.member("admin", owner));

    await expect(attention().typing(outside, id, true)).rejects.toThrow(
      ConversationNotFoundError,
    );
    await expect(attention().poke(outside, id)).rejects.toThrow(
      ConversationNotFoundError,
    );
    expect(test.live.takeOf(owner.id)).toEqual([]);
  });
});
