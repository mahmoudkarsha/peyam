import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { ConversationMemberResponse } from "@/contexts/chat/features/conversations/index.js";
import {
  add,
  type ChatApp,
  group,
  history,
  remove,
  seen,
  startChat,
  write,
} from "../../../support/chat/chat.js";
import { outcomeOf } from "../../../support/organizations/members.js";
import type { Member } from "../../../support/people.js";
import { whileHeld } from "../../../support/while-held.js";

let test: ChatApp;
let owner: Member;
let member: Member;
let late: Member;
beforeAll(async () => {
  test = await startChat();
});
afterAll(async () => test.app.close());
beforeEach(async () => {
  owner = await test.people.member("owner");
  member = await test.people.member("member", owner);
  late = await test.people.member("member", owner);
});

const membersOf = async (who: Member, id: string, query = "") =>
  (await who.get(`/v1/conversations/${id}/members${query}`).expect(200))
    .body as { items: ConversationMemberResponse[]; nextCursor?: string };
const setRole = (who: Member, id: string, whom: Member, role: string) =>
  who.patch(`/v1/conversations/${id}/members/${whom.id}`, { role });

describe("adding people", () => {
  it("lets them see only what comes after", async () => {
    const { id } = await group(owner, [member]);
    await write(owner, id, "before");
    test.live.forget();

    const added = await add(owner, id, [late, member]).expect(200);
    const whenAdded = test.live.takeOf(late.id);
    const after = await write(owner, id, "after");

    expect(added.body).toMatchObject({ memberCount: 3 });
    expect(whenAdded).toMatchObject([
      {
        type: "CONVERSATION_CHANGED",
        body: { conversation: { lastNumber: 1, unreadCount: 0 } },
      },
    ]);
    expect(JSON.stringify(whenAdded)).not.toContain("before");
    expect(await history(late, id)).toEqual({ items: [after], hasMore: false });
    expect(await seen(late, id)).toMatchObject({
      lastNumber: 2,
      unreadCount: 1,
      lastMessage: { text: "after" },
    });
  });

  it("is only for admins, and leaves out who isn't in the organization", async () => {
    const other = await test.people.member("owner");
    const { id } = await group(owner, [member]);
    test.live.forget();

    expect(outcomeOf(await add(member, id, [late]))).toBe("403 FORBIDDEN");
    const answer = await add(owner, id, [other]).expect(200);

    expect(answer.body).toMatchObject({ memberCount: 2 });
    expect(test.live.takeOf(owner.id)).toEqual([]);
  });

  it("lets somebody who comes back begin again", async () => {
    const { id } = await group(owner, [member]);
    await write(owner, id, "old");
    await remove(owner, id, member).expect(204);

    await add(owner, id, [member]).expect(200);

    expect((await history(member, id)).items).toEqual([]);
    expect(await seen(member, id)).not.toHaveProperty("lastMessage");
  });
});

describe("the members", () => {
  it("are listed page by page, the admins first", async () => {
    const { id } = await group(owner, [member, late]);
    await write(owner, id, "Hi");

    const first = await membersOf(member, id, "?limit=1");
    const rest = await membersOf(
      member,
      id,
      `?limit=5&cursor=${String(first.nextCursor)}`,
    );

    expect(first.items).toEqual([
      {
        userId: owner.id,
        name: "Mia Test",
        role: "ADMIN",
        deliveredNumber: 1,
        readNumber: 1,
        joinedAt: expect.any(String) as string,
      },
    ]);
    expect(rest.items.map(({ userId }) => userId)).toEqual(
      [member.id, late.id].toSorted(),
    );
    expect(rest).not.toHaveProperty("nextCursor");
  });
});

describe("removing somebody", () => {
  it("is only for admins, and they hear nothing of the group any more", async () => {
    const { id } = await group(owner, [member, late]);
    test.live.forget();

    expect(outcomeOf(await remove(late, id, member))).toBe("403 FORBIDDEN");
    await remove(owner, id, member).expect(204);
    await write(owner, id, "without you");

    expect(test.live.takeOf(member.id)).toEqual([
      { type: "CONVERSATION_REMOVED", body: { conversationId: id } },
    ]);
    expect(test.live.inRoom(id)).not.toContain(member.id);
    expect(test.live.typesOf(late.id)).toEqual([
      "CONVERSATION_CHANGED",
      "MESSAGE_CREATED",
    ]);
    expect(outcomeOf(await member.get(`/v1/conversations/${id}`))).toBe(
      "404 CONVERSATION_NOT_FOUND",
    );
    expect(outcomeOf(await remove(owner, id, member))).toBe(
      "404 CONVERSATION_MEMBER_NOT_FOUND",
    );
  });
});

describe("leaving", () => {
  it("makes the oldest member an admin after the last one", async () => {
    const { id } = await group(owner, [member]);
    await add(owner, id, [late]).expect(200);

    await remove(owner, id, owner).expect(204);

    expect(await seen(member, id)).toMatchObject({
      myRole: "ADMIN",
      memberCount: 2,
    });
    expect((await seen(late, id)).myRole).toBe("MEMBER");
  });

  it("deletes the group with the last one", async () => {
    const { id } = await group(owner, []);
    test.live.forget();

    await remove(owner, id, owner).expect(204);

    expect(test.live.typesOf(owner.id)).toEqual(["CONVERSATION_REMOVED"]);
    expect(outcomeOf(await owner.get(`/v1/conversations/${id}`))).toBe(
      "404 CONVERSATION_NOT_FOUND",
    );
  });

  it("leaves an admin when both of them go at the same moment", async () => {
    const { id } = await group(owner, [member, late]);
    await setRole(owner, id, member, "ADMIN").expect(200);

    await whileHeld(
      {
        organizationId: owner.organizationId,
        table: "chat.conversations",
        id,
      },
      [
        async () => remove(owner, id, owner),
        async () => remove(member, id, member),
      ],
    );

    expect(await seen(late, id)).toMatchObject({
      myRole: "ADMIN",
      memberCount: 1,
    });
  });
});

describe("the roles", () => {
  it("are given by admins, and one of them always stays", async () => {
    const { id } = await group(owner, [member]);

    expect(outcomeOf(await setRole(owner, id, owner, "MEMBER"))).toBe(
      "409 CONVERSATION_LAST_ADMIN",
    );
    expect(outcomeOf(await setRole(member, id, member, "ADMIN"))).toBe(
      "403 FORBIDDEN",
    );
    test.live.forget();
    const answer = await setRole(owner, id, member, "ADMIN").expect(200);

    expect(answer.body).toMatchObject({ userId: member.id, role: "ADMIN" });
    expect(test.live.takeOf(member.id)).toMatchObject([
      { body: { conversation: { myRole: "ADMIN" } } },
    ]);
    await setRole(owner, id, owner, "MEMBER").expect(200);
    expect((await seen(owner, id)).myRole).toBe("MEMBER");
  });

  it("are only for people in the group", async () => {
    const { id } = await group(owner, [member]);
    const nobody = { ...late, id: randomUUID() };

    const answers = [
      await setRole(owner, id, late, "ADMIN"),
      await setRole(owner, id, nobody, "ADMIN"),
    ];

    expect(answers.map(outcomeOf)).toEqual([
      "404 CONVERSATION_MEMBER_NOT_FOUND",
      "404 CONVERSATION_MEMBER_NOT_FOUND",
    ]);
  });
});
