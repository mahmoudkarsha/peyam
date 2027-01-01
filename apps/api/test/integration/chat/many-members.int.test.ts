import { randomUUID } from "node:crypto";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import {
  add,
  type ChatApp,
  group,
  remove,
  seen,
  startChat,
  write,
} from "../../support/chat/chat.js";
import { asOwner } from "../../support/databases.js";
import type { Member } from "../../support/people.js";

const MANY = 300;
/** An event, and the jobs after it, each wait for the next look into the outbox. */
const PATIENCE = { timeout: 10_000, interval: 100 };

let test: ChatApp;
let owner: Member;
let member: Member;
let id: string;
beforeAll(async () => {
  test = await startChat({ receives: true });
});
afterAll(async () => test.app.close());
beforeEach(async () => {
  owner = await test.people.member("owner");
  member = await test.people.member("member", owner);
  ({ id } = await group(owner, [member]));
  await asOwner(
    owner.organizationId,
    `insert into chat.conversation_members (id, organization_id, conversation_id, user_id, role)
     select gen_random_uuid(), $1, $2, gen_random_uuid(), 'MEMBER' from generate_series(1, $3::int)`,
    [owner.organizationId, id, MANY],
  );
  await asOwner(
    owner.organizationId,
    "update chat.conversations set member_count = member_count + $2::int where id = $1",
    [id, MANY],
  );
  test.live.forget();
});

describe("a group with very many members", () => {
  it("hears of a change from a job, each with their own numbers", async () => {
    await owner.patch(`/v1/conversations/${id}`, { name: "All" }).expect(200);

    const people = await asOwner<{ user_id: string }>(
      owner.organizationId,
      "select user_id from chat.conversation_members where conversation_id = $1",
      [id],
    );
    const told = new Set<string>();
    await vi.waitFor(() => {
      for (const { user_id: userId } of people)
        if (test.live.typesOf(userId).includes("CONVERSATION_CHANGED"))
          told.add(userId);
      expect(told.size).toBe(MANY + 2);
    }, PATIENCE);
  });

  it("gets its messages in the room, without how far the others are", async () => {
    await write(owner, id, "Hi");

    expect(test.live.typesOf(member.id)).toEqual(["MESSAGE_CREATED"]);
    const view = await seen(member, id);
    expect(view.memberCount).toBe(MANY + 2);
    expect(view).not.toHaveProperty("readByAllNumber");
    const receipt = await member
      .put(`/v1/conversations/${id}/receipt`, { readNumber: 1 })
      .expect(200);
    expect(receipt.body).not.toHaveProperty("readByAllNumber");
    expect(test.live.typesOf(member.id)).toEqual(["RECEIPT_CHANGED"]);
    expect(test.live.takeOf(owner.id)).toHaveLength(1);
  });

  it("lets new people into the room, and never shows them a quote from before", async () => {
    const old = await write(owner, id, "from-before");
    const late = await test.people.member("member", owner);
    await add(owner, id, [late]).expect(200);
    await vi.waitFor(() => {
      expect(test.live.inRoom(id)).toContain(late.id);
      expect(test.live.typesOf(late.id)).toEqual(["CONVERSATION_CHANGED"]);
    }, PATIENCE);
    // The job tells all of them, and this one may come first.
    await vi.waitFor(() => {
      expect(test.live.typesOf(member.id)).toContain("CONVERSATION_CHANGED");
    }, PATIENCE);
    test.live.forget();

    await write(owner, id, "yes", old.id);

    const [told] = test.live.takeOf(late.id);
    expect(JSON.stringify(told)).toContain("yes");
    expect(JSON.stringify(told)).not.toContain("from-before");
    expect(JSON.stringify(test.live.takeOf(member.id))).toContain(
      "from-before",
    );
  });
});

describe("the messages of a deleted group", () => {
  it("are removed by a job, and their files are free", async () => {
    const own = await group(owner, [member]);
    const { id: fileId } = test.files.add(owner.id);
    await owner
      .post(`/v1/conversations/${own.id}/messages`, {
        clientMessageId: randomUUID(),
        type: "FILE",
        fileId,
      })
      .expect(201);
    await asOwner(
      owner.organizationId,
      `insert into chat.messages (id, organization_id, conversation_id, number, client_message_id, sender_user_id, type)
       select gen_random_uuid(), $1, $2, n, gen_random_uuid(), $3, 'LIKE' from generate_series(2, 1200) n`,
      [owner.organizationId, own.id, owner.id],
    );

    await owner.delete(`/v1/conversations/${own.id}`).expect(204);

    await vi.waitFor(async () => {
      const left = await asOwner(
        owner.organizationId,
        `select id from chat.messages where conversation_id = $1
         union all select id from chat.conversations where id = $1`,
        [own.id],
      );
      expect(left).toEqual([]);
    }, PATIENCE);
    expect(test.files.released).toContain(fileId);
  });
});

describe("somebody who leaves the organization", () => {
  const leave = async (who: Member) =>
    owner.delete(`/v1/members/${who.id}`).expect(204);

  it("leaves its groups: the oldest member becomes the admin, and an empty one goes", async () => {
    const admin = await test.people.member("admin", owner);
    const [shared, alone] = [
      await group(admin, [member]),
      await group(admin, []),
    ];
    await write(admin, shared.id, "stays");
    test.live.forget();

    await leave(admin);

    await vi.waitFor(async () => {
      expect(await seen(member, shared.id)).toMatchObject({
        myRole: "ADMIN",
        memberCount: 1,
        lastMessage: { text: "stays", sender: { name: "Mia Test" } },
      });
      const left = await asOwner(
        owner.organizationId,
        "select id from chat.conversations where id = $1",
        [alone.id],
      );
      expect(left).toEqual([]);
    }, PATIENCE);
    expect(test.live.typesOf(member.id)).toContain("CONVERSATION_CHANGED");
  });

  it("keeps the groups of others", async () => {
    const other = await test.people.member("member", owner);
    const shared = await group(owner, [member, other]);

    await leave(member);

    await vi.waitFor(async () => {
      expect((await seen(owner, shared.id)).memberCount).toBe(2);
    }, PATIENCE);
    expect((await seen(other, shared.id)).myRole).toBe("MEMBER");
    await remove(owner, shared.id, other).expect(204);
  });
});
