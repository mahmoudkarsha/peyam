import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { MessageResponse } from "@/contexts/chat/shared/message.js";
import { startApp, type TestApp } from "../../support/app.js";
import {
  add,
  direct,
  group,
  history,
  post,
  seen,
  write,
} from "../../support/chat/chat.js";
import { pdf, sent, sentPhoto, shown } from "../../support/chat/files.js";
import { asOwner } from "../../support/databases.js";
import { outcomeOf } from "../../support/organizations/members.js";
import type { Member } from "../../support/people.js";
import { whileHeld } from "../../support/while-held.js";

let test: TestApp;
let owner: Member;
let member: Member;
let outside: Member;
beforeAll(async () => {
  test = await startApp({ receives: false });
});
afterAll(async () => test.app.close());
beforeEach(async () => {
  owner = await test.people.member("owner");
  member = await test.people.member("member", owner);
  outside = await test.people.member("admin", owner);
});

const send = (who: Member, conversationId: string, fileId: string) =>
  post(who, conversationId, { type: "IMAGE", fileId });
const sendWell = async (conversationId: string, fileId: string) =>
  (await send(owner, conversationId, fileId).expect(201))
    .body as MessageResponse;
const look = async (who: Member, fileId: string) =>
  outcomeOf(await who.get(`/v1/files/${fileId}`));
const remove = async ({ id }: MessageResponse) =>
  owner.delete(`/v1/messages/${id}`).expect(204);
const fileRow = (fileId: string) => ({
  organizationId: owner.organizationId,
  table: "chat.files",
  id: fileId,
});
const GONE = "404 FILE_NOT_FOUND";

describe("a file in a message", () => {
  it("is seen by who is in the conversation, until the last message with it is deleted", async () => {
    const fileId = await sentPhoto(owner);
    const two = await direct(owner, member);
    const own = await group(owner, []);
    expect(await look(member, fileId)).toBe(GONE);

    const first = await sendWell(two.id, fileId);
    const second = await sendWell(own.id, fileId);

    const { name, contentType, sizeBytes } = await shown(member, fileId);
    expect((await history(member, two.id)).items[0]?.file).toEqual({
      id: fileId,
      name,
      contentType,
      sizeBytes,
    });
    expect(await look(outside, fileId)).toBe(GONE);
    await remove(first);
    expect(await look(member, fileId)).toBe(GONE);
    await shown(owner, fileId);
    await remove(second);
    expect(await look(owner, fileId)).toBe(GONE);
  });

  it("isn't seen by whoever joined after it", async () => {
    const fileId = await sentPhoto(owner);
    const { id } = await group(owner, [member]);
    await sendWell(id, fileId);

    await add(owner, id, [outside]).expect(200);

    await shown(member, fileId);
    expect(await look(outside, fileId)).toBe(GONE);
  });

  it("isn't seen any more by who leaves the group, is removed from it or from the organization", async () => {
    const fileId = await sentPhoto(owner);
    const gone = await test.people.member("member", owner);
    const { id } = await group(owner, [member, outside, gone]);
    await sendWell(id, fileId);
    for (const who of [member, outside, gone])
      // oxlint-disable-next-line no-await-in-loop -- one after the other
      await shown(who, fileId);
    const out = async (by: Member, { id: userId }: Member) =>
      by.delete(`/v1/conversations/${id}/members/${userId}`).expect(204);

    await out(member, member);
    await out(owner, outside);
    await owner.delete(`/v1/members/${gone.id}`).expect(204);

    expect(await look(member, fileId)).toBe(GONE);
    expect(await look(outside, fileId)).toBe(GONE);
    expect(await look(gone, fileId)).toBe("403 NO_ORGANIZATION");
    await shown(owner, fileId);
  });

  it("has to be one's own, checked, and for messages", async () => {
    const { id } = await direct(owner, member);
    const waiting = await sent(owner, pdf());
    const picture = await sentPhoto(owner, "CONVERSATION_PICTURE");
    const theirs = await sentPhoto(member);

    const answers = [
      await send(owner, id, waiting.id),
      await send(owner, id, picture),
      await send(owner, id, theirs),
    ];

    expect(answers.map(outcomeOf)).toEqual([
      "409 FILE_NOT_READY",
      "422 FILE_NOT_USABLE",
      "422 FILE_NOT_USABLE",
    ]);
    expect((await seen(owner, id)).lastNumber).toBe(0);
  });
});

describe("the same file at the same moment", () => {
  it("stays when a message takes it while the other one is deleted", async () => {
    const fileId = await sentPhoto(owner);
    const two = await direct(owner, member);
    const own = await group(owner, []);
    const first = await sendWell(two.id, fileId);

    await whileHeld(fileRow(fileId), [
      async () => send(owner, own.id, fileId).expect(201),
      async () => remove(first),
    ]);

    await shown(owner, fileId);
    expect((await history(owner, own.id)).items[0]?.file?.id).toBe(fileId);
  });

  it("isn't taken any more when it was released first", async () => {
    const fileId = await sentPhoto(owner);
    const two = await direct(owner, member);
    const own = await group(owner, []);
    const first = await sendWell(two.id, fileId);
    const outcomes: string[] = [];

    await whileHeld(fileRow(fileId), [
      async () => remove(first),
      async () => {
        outcomes.push(outcomeOf(await send(owner, own.id, fileId)));
      },
    ]);

    expect(outcomes).toEqual(["422 FILE_NOT_USABLE"]);
    expect((await seen(owner, own.id)).lastNumber).toBe(0);
  });
});

describe("the picture of a group", () => {
  const give = (id: string, pictureFileId: string | null) =>
    owner.patch(`/v1/conversations/${id}`, { pictureFileId }).expect(200);

  it("is seen by its members, and stays while another group has it", async () => {
    const fileId = await sentPhoto(owner, "CONVERSATION_PICTURE");
    const first = await group(owner, [member]);
    const second = await group(owner, []);
    await give(first.id, fileId);
    await give(second.id, fileId);
    await shown(member, fileId);
    expect(await look(outside, fileId)).toBe(GONE);

    await owner.delete(`/v1/conversations/${first.id}`).expect(204);

    expect(await look(member, fileId)).toBe(GONE);
    await shown(owner, fileId);
    await give(second.id, null);
    expect(await look(owner, fileId)).toBe(GONE);
  });

  it("stays when a group takes it while another one gives it up", async () => {
    const fileId = await sentPhoto(owner, "CONVERSATION_PICTURE");
    const [first, second] = [await group(owner, []), await group(owner, [])];
    await give(first.id, fileId);

    await whileHeld(fileRow(fileId), [
      async () => give(second.id, fileId),
      async () => give(first.id, null),
    ]);

    await shown(owner, fileId);
    expect(await seen(owner, second.id)).toMatchObject({
      pictureFileId: fileId,
    });
  });
});

describe("deleting a message with a photo", () => {
  it("also removes the file from the table", async () => {
    const { id } = await direct(owner, member);
    const message = await sendWell(id, await sentPhoto(owner));
    await write(member, id, "nice", message.id);

    await remove(message);

    const files = await asOwner(
      owner.organizationId,
      "select id from chat.files where organization_id = $1",
      [owner.organizationId],
    );
    expect(files).toEqual([]);
  });
});
