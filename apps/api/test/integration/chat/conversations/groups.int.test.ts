import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { ConversationResponse } from "@/contexts/chat/features/conversations/index.js";
import {
  type ChatApp,
  direct,
  group,
  seen,
  startChat,
  write,
} from "../../../support/chat/chat.js";
import { asOwner } from "../../../support/databases.js";
import { entriesBy } from "../../../support/operations/console.js";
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

const create = (who: Member, values: object = {}) =>
  who.post("/v1/conversations", {
    type: "GROUP",
    name: "Team",
    memberUserIds: [],
    ...values,
  });

describe("making a group", () => {
  it("makes its maker the admin, and its members hear of it", async () => {
    const answer = await create(owner, {
      name: "  Team  ",
      memberUserIds: [member.id, owner.id],
    });

    const made = answer.body as ConversationResponse;
    expect(answer.status).toBe(201);
    expect(answer.headers["location"]).toBe(`/v1/conversations/${made.id}`);
    expect(made).toMatchObject({
      type: "GROUP",
      name: "Team",
      createdByUserId: owner.id,
      myRole: "ADMIN",
      memberCount: 2,
    });
    expect(made).not.toHaveProperty("otherMember");
    expect(test.live.takeOf(member.id)).toEqual([
      {
        type: "CONVERSATION_CHANGED",
        body: { conversation: { ...made, myRole: "MEMBER" } },
      },
    ]);
  });

  it("leaves out people who aren't in the organization", async () => {
    const other = await test.people.member("owner");

    const made = await create(owner, {
      memberUserIds: [other.id, randomUUID(), member.id],
    }).expect(201);

    expect(made.body).toMatchObject({ memberCount: 2 });
    expect(test.live.takeOf(other.id)).toEqual([]);
  });

  it("is only for members who were given that right", async () => {
    expect(outcomeOf(await create(member))).toBe("403 FORBIDDEN");
    await withHandle(owner.organizationId, member.id, "shero");
    await owner
      .patch(`/v1/members/${member.id}`, { createsGroups: true })
      .expect(200);

    expect((await create(member)).status).toBe(201);
  });

  it("with the same key makes one, also at the same moment, and never shows that of somebody else", async () => {
    const admin = await test.people.member("admin", owner);
    const key = randomUUID();
    const send = async (who: Member) =>
      (await create(who).set("Idempotency-Key", key).expect(201))
        .body as ConversationResponse;

    const made = await Promise.all([send(owner), send(owner)]);
    made.push(await send(owner));

    expect(new Set(made.map(({ id }) => id)).size).toBe(1);
    expect((await send(admin)).id).not.toBe(made[0]?.id);
  });

  it.each([
    [{ name: " " }, "name"],
    [{ name: "x".repeat(81) }, "name"],
    [{ type: "DIRECT" }, "type"],
    [{ memberUserIds: ["somebody"] }, "memberUserIds"],
    [{ memberUserIds: undefined }, "memberUserIds"],
  ])("refuses %o", async (values, field) => {
    const answer = await create(owner, values);

    expect(answer.status).toBe(400);
    expect(answer.body).toMatchObject({ errors: [{ field }] });
  });
});

describe("the list", () => {
  const list = async (who: Member, query = "") =>
    (await who.get(`/v1/conversations${query}`).expect(200)).body as {
      items: ConversationResponse[];
      nextCursor?: string;
    };

  it("has the last active first, page by page, and only one's own", async () => {
    const first = await group(owner, [member]);
    const second = await direct(owner, member);
    const third = await group(owner, []);
    await write(member, first.id, "news");

    const page = await list(owner, "?limit=2");
    const rest = await list(
      owner,
      `?limit=2&cursor=${String(page.nextCursor)}`,
    );

    const ids = [...page.items, ...rest.items].map(({ id }) => id);
    expect(ids).toEqual([first.id, third.id, second.id]);
    expect(rest.nextCursor).toBeUndefined();
    expect(page.items[0]).toEqual(await seen(owner, first.id));
    expect((await list(member)).items.map(({ id }) => id)).toEqual([
      first.id,
      second.id,
    ]);
  });
});

describe("changing a group", () => {
  const change = (who: Member, id: string, changes: object) =>
    who.patch(`/v1/conversations/${id}`, changes);

  it("is for its admins, and everybody in it hears of it", async () => {
    const { id } = await group(owner, [member]);
    test.live.forget();

    const answer = await change(owner, id, { name: "Crew" });

    expect(answer.status).toBe(200);
    expect(answer.body).toMatchObject({ name: "Crew" });
    expect(test.live.takeOf(member.id)).toMatchObject([
      {
        type: "CONVERSATION_CHANGED",
        body: { conversation: { name: "Crew" } },
      },
    ]);
    expect(outcomeOf(await change(member, id, { name: "Mine" }))).toBe(
      "403 FORBIDDEN",
    );
    expect(outcomeOf(await change(owner, id, {}))).toBe(
      "400 VALIDATION_FAILED",
    );
    expect(outcomeOf(await change(owner, id, { name: null }))).toBe(
      "400 VALIDATION_FAILED",
    );
  });

  it("takes only a picture of one's own for groups, and frees the one before", async () => {
    const { id } = await group(owner, [member]);
    const [first, second] = [1, 2].map(() =>
      test.files.add(owner.id, "CONVERSATION_PICTURE"),
    );
    const ofMessage = test.files.add(owner.id);
    const ofOther = test.files.add(member.id, "CONVERSATION_PICTURE");
    const take = async (pictureFileId: string | null | undefined) =>
      change(owner, id, { pictureFileId });

    expect((await take(first?.id)).body).toMatchObject({
      pictureFileId: first?.id,
    });
    expect(outcomeOf(await take(ofMessage.id))).toBe("422 FILE_NOT_USABLE");
    expect(outcomeOf(await take(ofOther.id))).toBe("422 FILE_NOT_USABLE");
    await take(second?.id).then(({ status }) => {
      expect(status).toBe(200);
    });
    expect((await take(null)).body).not.toHaveProperty("pictureFileId");
    expect(test.files.released).toEqual([first?.id, second?.id]);
  });
});

describe("deleting a group", () => {
  it("removes it for everybody at once, and its messages with the job", async () => {
    const { id } = await group(owner, [member]);
    await write(member, id, "a secret");
    test.live.forget();

    expect(outcomeOf(await member.delete(`/v1/conversations/${id}`))).toBe(
      "403 FORBIDDEN",
    );
    await owner.delete(`/v1/conversations/${id}`).expect(204);

    const removed = [
      { type: "CONVERSATION_REMOVED", body: { conversationId: id } },
    ];
    expect(test.live.takeOf(member.id)).toEqual(removed);
    expect(test.live.takeOf(owner.id)).toEqual(removed);
    expect(test.live.inRoom(id)).toEqual([]);
    expect(outcomeOf(await owner.get(`/v1/conversations/${id}`))).toBe(
      "404 CONVERSATION_NOT_FOUND",
    );
    const jobs = await asOwner<{ type: string }>(
      owner.organizationId,
      "select type from outbox where subject = $1",
      [id],
    );
    expect(jobs).toEqual([{ type: "api.remove-conversation" }]);
  });

  it("is in the audit log without its name", async () => {
    const { id } = await group(owner, [member]);
    await owner.delete(`/v1/conversations/${id}`).expect(204);

    const entries = await entriesBy(owner.id);

    expect(entries.map(({ action, after }) => ({ action, after }))).toEqual([
      { action: "conversation.created", after: { type: "GROUP" } },
      { action: "conversation.deleted", after: { type: "GROUP" } },
    ]);
  });
});
