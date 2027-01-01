import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  type ChatApp,
  direct,
  seen,
  startChat,
  write,
} from "../../../support/chat/chat.js";
import { asOwner } from "../../../support/databases.js";
import {
  outcomeOf,
  withHandle,
} from "../../../support/organizations/members.js";
import type { Member } from "../../../support/people.js";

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

const open = async (who: Member, userId: string) =>
  outcomeOf(await who.put(`/v1/direct-conversations/${userId}`, {}));

describe("writing to a colleague", () => {
  it("opens one conversation for the two, which both hear of once", async () => {
    await withHandle(owner.organizationId, owner.id, "mia");

    const first = await direct(owner, member);
    const second = await direct(member, owner);

    expect(second.id).toBe(first.id);
    expect(first).toEqual({
      id: first.id,
      type: "DIRECT",
      otherMember: { userId: member.id, name: "Mia Test" },
      createdByUserId: owner.id,
      myRole: "MEMBER",
      memberCount: 2,
      lastNumber: 0,
      unreadCount: 0,
      myDeliveredNumber: 0,
      myReadNumber: 0,
      deliveredToAllNumber: 0,
      readByAllNumber: 0,
      lastActivityAt: first.createdAt,
      createdAt: first.createdAt,
    });
    expect(second.otherMember).toEqual({
      userId: owner.id,
      name: "Mia Test",
      handle: "mia",
    });
    expect(test.live.takeOf(member.id)).toEqual([
      { type: "CONVERSATION_CHANGED", body: { conversation: second } },
    ]);
    expect(test.live.takeOf(owner.id)).toHaveLength(1);
    expect(test.live.inRoom(first.id)).toEqual(
      [owner.id, member.id].toSorted(),
    );
  });

  it("opens one when both begin at the same moment", async () => {
    const opened = await Promise.all([
      direct(owner, member),
      direct(member, owner),
      direct(owner, member),
    ]);

    expect(new Set(opened.map(({ id }) => id)).size).toBe(1);
    expect(opened.map(({ memberCount }) => memberCount)).toEqual([2, 2, 2]);
  });

  it("isn't possible with oneself, and with nobody from outside", async () => {
    const other = await test.people.member("owner");

    expect(await open(owner, owner.id)).toBe("422 CONVERSATION_WITH_SELF");
    expect(await open(owner, other.id)).toBe("404 MEMBER_NOT_FOUND");
    expect(await open(owner, randomUUID())).toBe("404 MEMBER_NOT_FOUND");
  });
});

describe("a direct conversation", () => {
  it("is never renamed, left, deleted or given to others", async () => {
    const third = await test.people.member("member", owner);
    const { id } = await direct(owner, member);
    const path = `/v1/conversations/${id}`;

    const answers = await Promise.all([
      owner.patch(path, { name: "Us" }),
      owner.delete(path),
      owner.post(`${path}/members`, { userIds: [third.id] }),
      owner.patch(`${path}/members/${member.id}`, { role: "ADMIN" }),
      owner.delete(`${path}/members/${member.id}`),
      owner.delete(`${path}/members/${owner.id}`),
    ]);

    expect(answers.map(outcomeOf)).toEqual(
      answers.map(() => "409 CONVERSATION_IS_DIRECT"),
    );
  });

  it("stays with its name when the other one leaves the organization", async () => {
    const { id } = await direct(owner, member);
    await write(member, id, "bye");

    await owner.delete(`/v1/members/${member.id}`).expect(204);

    expect(await seen(owner, id)).toMatchObject({
      otherMember: { userId: member.id, name: "Mia Test" },
      lastMessage: { text: "bye" },
      memberCount: 2,
    });
    expect(await open(owner, member.id)).toBe("404 MEMBER_NOT_FOUND");
  });

  it("shows an empty name when the account was erased", async () => {
    const { id } = await direct(owner, member);
    await asOwner(
      owner.organizationId,
      "update chat.conversation_members set user_id = $2 where user_id = $1",
      [member.id, randomUUID()],
    );

    const { otherMember } = await seen(owner, id);

    expect(otherMember?.name).toBe("");
  });
});
