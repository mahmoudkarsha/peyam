import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { ChatFileReader } from "@/contexts/chat/features/file-access/index.js";
import type { MessageResponse } from "@/contexts/chat/shared/message.js";
import {
  add,
  changes,
  type ChatApp,
  cursorOf,
  group,
  history,
  post,
  seen,
  startChat,
  write,
} from "../../support/chat/chat.js";
import { outcomeOf } from "../../support/organizations/members.js";
import type { Member } from "../../support/people.js";

const SECRET = "from-before";

let test: ChatApp;
let owner: Member;
let early: Member;
let late: Member;
let id: string;
let old: MessageResponse;
let cursor: string;
beforeAll(async () => {
  test = await startChat();
});
afterAll(async () => test.app.close());
beforeEach(async () => {
  owner = await test.people.member("owner");
  early = await test.people.member("member", owner);
  late = await test.people.member("member", owner);
  ({ id } = await group(owner, [early]));
  old = await write(early, id, SECRET);
  cursor = await cursorOf(late);
  await add(owner, id, [late]).expect(200);
  test.live.forget();
});

describe("somebody who joined later", () => {
  it("doesn't read an old message in a quote, wherever it comes", async () => {
    const answer = await write(owner, id, "yes", old.id);

    const places = [
      test.live.takeOf(late.id),
      await history(late, id),
      await seen(late, id),
      await changes(late, cursor),
    ];

    expect(answer.replyTo).toMatchObject({ text: SECRET });
    expect((await history(early, id)).items[1]?.replyTo).toMatchObject({
      text: SECRET,
    });
    for (const place of places) {
      expect(JSON.stringify(place)).toContain("yes");
      expect(JSON.stringify(place)).not.toContain(SECRET);
    }
  });

  it("hears nothing when an old message is edited or deleted", async () => {
    await early
      .patch(`/v1/messages/${old.id}`, { text: `${SECRET} 2` })
      .expect(200);
    await owner.delete(`/v1/messages/${old.id}`).expect(204);

    expect(test.live.typesOf(early.id)).toEqual([
      "MESSAGE_CHANGED",
      "MESSAGE_CHANGED",
    ]);
    expect(test.live.takeOf(late.id)).toEqual([]);
    expect((await changes(late, cursor)).messages).toEqual([]);
  });

  it("doesn't reach an old message, also as an admin of the group", async () => {
    await owner
      .patch(`/v1/conversations/${id}/members/${late.id}`, { role: "ADMIN" })
      .expect(200);

    const answers = [
      await late.delete(`/v1/messages/${old.id}`),
      await late.patch(`/v1/messages/${old.id}`, { text: "x" }),
      await post(late, id, { type: "LIKE", replyToMessageId: old.id }),
    ];

    expect(answers.map(outcomeOf)).toEqual([
      "404 MESSAGE_NOT_FOUND",
      "404 MESSAGE_NOT_FOUND",
      "422 MESSAGE_QUOTE_NOT_FOUND",
    ]);
    expect((await history(late, id, "?afterNumber=0")).items).toEqual([]);
  });

  it("is counted as unread only for what came after", async () => {
    await write(owner, id, "new");

    expect(await seen(late, id)).toMatchObject({ unreadCount: 1 });
    expect(await seen(early, id)).toMatchObject({ unreadCount: 1 });
  });
});

describe("who may see a file", () => {
  it("is whoever may read a message with it", async () => {
    const access = test.app.get(ChatFileReader);
    const { organizationId } = owner;
    const before = test.files.add(owner.id);
    const after = test.files.add(owner.id);
    const other = await group(owner, [early]);
    const send = async (conversationId: string, fileId: string) =>
      (await post(owner, conversationId, { type: "FILE", fileId }).expect(201))
        .body as MessageResponse;
    await send(other.id, before.id);
    const sent = await send(id, after.id);
    const maySee = async (who: Member, fileId: string) =>
      access.maySee({ organizationId, userId: who.id }, fileId);

    expect(await maySee(early, before.id)).toBe(true);
    expect(await maySee(late, before.id)).toBe(false);
    expect(await maySee(late, after.id)).toBe(true);
    await add(owner, other.id, [late]).expect(200);
    expect(await maySee(late, before.id)).toBe(false);
    await owner.delete(`/v1/messages/${sent.id}`).expect(204);
    expect(await maySee(late, after.id)).toBe(false);
  });

  it("is everybody in a group for its picture, and nobody else", async () => {
    const access = test.app.get(ChatFileReader);
    const picture = test.files.add(owner.id, "CONVERSATION_PICTURE");
    await owner
      .patch(`/v1/conversations/${id}`, { pictureFileId: picture.id })
      .expect(200);
    const outside = await test.people.member("admin", owner);
    const stranger = await test.people.member("owner");

    const maySee = async (who: Member) =>
      access.maySee(
        { organizationId: who.organizationId, userId: who.id },
        picture.id,
      );

    expect(await maySee(late)).toBe(true);
    expect(await maySee(outside)).toBe(false);
    expect(await maySee(stranger)).toBe(false);
  });
});
