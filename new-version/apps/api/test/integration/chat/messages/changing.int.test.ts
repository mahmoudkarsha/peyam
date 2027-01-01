import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { MessageResponse } from "@/contexts/chat/shared/message.js";
import {
  type ChatApp,
  group,
  history,
  post,
  seen,
  startChat,
  write,
} from "../../../support/chat/chat.js";
import { asOwner } from "../../../support/databases.js";
import { outcomeOf } from "../../../support/organizations/members.js";
import type { Member } from "../../../support/people.js";

let test: ChatApp;
let admin: Member;
let member: Member;
let other: Member;
let id: string;
beforeAll(async () => {
  test = await startChat();
});
afterAll(async () => test.app.close());
beforeEach(async () => {
  admin = await test.people.member("owner");
  member = await test.people.member("member", admin);
  other = await test.people.member("member", admin);
  ({ id } = await group(admin, [member, other]));
});

const edit = (who: Member, messageId: string, text: string) =>
  who.patch(`/v1/messages/${messageId}`, { text });
const remove = (who: Member, messageId: string) =>
  who.delete(`/v1/messages/${messageId}`);

describe("editing", () => {
  it("is for the sender, and everybody sees it", async () => {
    const { id: messageId } = await write(member, id, "helo");
    test.live.forget();

    const answer = await edit(member, messageId, "hello").expect(200);

    const message = answer.body as MessageResponse;
    expect(message).toMatchObject({ text: "hello", number: 1 });
    expect(message.editedAt).toBeDefined();
    expect(test.live.takeOf(other.id)).toEqual([
      { type: "MESSAGE_CHANGED", body: { message } },
    ]);
    expect((await seen(other, id)).lastMessage).toMatchObject({
      text: "hello",
    });
    expect(outcomeOf(await edit(admin, messageId, "x"))).toBe("403 FORBIDDEN");
    expect(outcomeOf(await edit(member, messageId, " "))).toBe(
      "400 VALIDATION_FAILED",
    );
  });

  it("with the same text changes nothing", async () => {
    const { id: messageId } = await write(member, id, "hello");
    test.live.forget();

    const answer = await edit(member, messageId, "hello").expect(200);

    expect(answer.body).not.toHaveProperty("editedAt");
    expect(test.live.takeOf(other.id)).toEqual([]);
  });

  it("is only for a text that is still there", async () => {
    const { id: fileId } = test.files.add(member.id);
    const file = await post(member, id, { type: "FILE", fileId }).expect(201);
    const gone = await write(member, id, "gone");
    await remove(member, gone.id).expect(204);

    const answers = [
      await edit(member, (file.body as MessageResponse).id, "x"),
      await edit(member, gone.id, "x"),
      await edit(member, randomUUID(), "x"),
    ];

    expect(answers.map(outcomeOf)).toEqual([
      "409 MESSAGE_NOT_EDITABLE",
      "409 MESSAGE_NOT_EDITABLE",
      "404 MESSAGE_NOT_FOUND",
    ]);
  });
});

describe("deleting", () => {
  it("leaves the number and takes everything else, also out of quotes", async () => {
    const file = test.files.add(member.id);
    const sent = await post(member, id, {
      type: "IMAGE",
      fileId: file.id,
      text: "a secret",
    }).expect(201);
    const { id: messageId } = sent.body as MessageResponse;
    await write(other, id, "nice", messageId);
    test.live.forget();

    await remove(member, messageId).expect(204);

    const [told] = test.live.takeOf(other.id);
    const { items } = await history(other, id);
    expect(items[0]).toMatchObject({ id: messageId, number: 1 });
    expect(items[0]?.deletedAt).toBeDefined();
    expect(items[0]).not.toHaveProperty("file");
    expect(told).toEqual({
      type: "MESSAGE_CHANGED",
      body: { message: items[0] },
    });
    expect(JSON.stringify(items)).not.toContain("a secret");
    expect(test.files.released).toContain(file.id);
    const rows = await asOwner(
      admin.organizationId,
      "select text, file_id, file_name from chat.messages where id = $1",
      [messageId],
    );
    expect(rows).toEqual([{ text: null, file_id: null, file_name: null }]);
  });

  it("keeps a file that another message has", async () => {
    const { id: fileId } = test.files.add(member.id);
    const send = async () =>
      (await post(member, id, { type: "FILE", fileId }).expect(201))
        .body as MessageResponse;
    const [first, second] = [await send(), await send()];

    await remove(member, first.id).expect(204);
    expect(test.files.released).not.toContain(fileId);
    await remove(member, second.id).expect(204);

    expect(test.files.released).toContain(fileId);
  });

  it("is for the sender and the admins of the group, and twice is as once", async () => {
    const first = await write(member, id, "one");
    const second = await write(admin, id, "two");
    test.live.forget();

    expect(outcomeOf(await remove(other, first.id))).toBe("403 FORBIDDEN");
    await remove(admin, first.id).expect(204);
    await remove(admin, first.id).expect(204);
    expect(outcomeOf(await remove(member, second.id))).toBe("403 FORBIDDEN");

    expect(test.live.typesOf(other.id)).toEqual(["MESSAGE_CHANGED"]);
  });
});
