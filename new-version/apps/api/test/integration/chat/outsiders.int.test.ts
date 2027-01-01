import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  changes,
  type ChatApp,
  cursorOf,
  direct,
  group,
  post,
  startChat,
  write,
} from "../../support/chat/chat.js";
import { logged } from "../../support/logged.js";
import { asOwner } from "../../support/databases.js";
import { entriesBy } from "../../support/operations/console.js";
import { outcomeOf } from "../../support/organizations/members.js";
import type { Member } from "../../support/people.js";

const SECRET = "the-secret-of-the-two";

let test: ChatApp;
/** In nobody's conversation, with every right that an organization has. */
let owner: Member;
let admin: Member;
let member: Member;
let stranger: Member;
beforeAll(async () => {
  test = await startChat();
  owner = await test.people.member("owner");
  admin = await test.people.member("admin", owner);
  member = await test.people.member("member", owner);
  stranger = await test.people.member("owner");
});
afterAll(async () => test.app.close());

/** Every operation on a conversation or a message, as somebody asks for it. */
async function askAll(
  who: Member,
  conversationId: string,
  messageId: string,
): Promise<string[]> {
  const path = `/v1/conversations/${conversationId}`;
  const answers = [
    await who.get(path),
    await who.patch(path, { name: "Mine" }),
    await who.get(`${path}/members`),
    await who.post(`${path}/members`, { userIds: [who.id] }),
    await who.patch(`${path}/members/${who.id}`, { role: "ADMIN" }),
    await who.delete(`${path}/members/${who.id}`),
    await who.get(`${path}/messages`),
    await who.post(`${path}/messages`, {
      clientMessageId: randomUUID(),
      type: "LIKE",
    }),
    await who.put(`${path}/receipt`, { readNumber: 1 }),
    await who.patch(`/v1/messages/${messageId}`, { text: "Mine" }),
    await who.delete(`/v1/messages/${messageId}`),
    await who.delete(path),
  ];
  return answers.map(outcomeOf);
}

describe("whoever isn't in a conversation", () => {
  it("gets the same answers as for one that doesn't exist, also as an owner", async () => {
    const team = await group(admin, [member]);
    const two = await direct(admin, member);
    const inTeam = await write(admin, team.id, SECRET);
    const inTwo = await write(admin, two.id, SECRET);

    const nothing = await askAll(owner, randomUUID(), randomUUID());

    expect(new Set(nothing)).toEqual(
      new Set(["404 CONVERSATION_NOT_FOUND", "404 MESSAGE_NOT_FOUND"]),
    );
    for (const who of [owner, stranger]) {
      // oxlint-disable no-await-in-loop -- one after the other
      expect(await askAll(who, team.id, inTeam.id)).toEqual(nothing);
      expect(await askAll(who, two.id, inTwo.id)).toEqual(nothing);
      // oxlint-enable no-await-in-loop
    }
  });

  it("finds nothing of it in a list, in the changes or in an answer", async () => {
    const before = await cursorOf(owner);
    const two = await direct(admin, member);
    const message = await write(admin, two.id, SECRET);
    const own = await group(owner, []);

    const list = await owner.get("/v1/conversations").expect(200);
    const changed = await changes(owner, before);
    const quoting = await owner.post(`/v1/conversations/${own.id}/messages`, {
      clientMessageId: randomUUID(),
      type: "LIKE",
      replyToMessageId: message.id,
    });

    expect(JSON.stringify([list.body, changed])).not.toContain(two.id);
    expect(changed.conversations.map(({ id }) => id)).toEqual([own.id]);
    expect(outcomeOf(quoting)).toBe("422 MESSAGE_QUOTE_NOT_FOUND");
    expect(test.live.takeOf(owner.id)).toHaveLength(1);
  });
});

describe("the text of a message", () => {
  it("is in no log, no job, no event and no audit entry", async () => {
    const lines = await logged(async () => {
      const { id } = await group(admin, [member]);
      const message = await write(admin, id, SECRET);
      await admin
        .patch(`/v1/messages/${message.id}`, { text: `${SECRET}!` })
        .expect(200);
      await write(member, id, "so", message.id);
      await admin.delete(`/v1/messages/${message.id}`).expect(204);
      // The database refuses the next one, and its error has all values.
      await asOwner(
        owner.organizationId,
        "update chat.conversations set last_number = 0 where id = $1",
        [id],
      );
      await post(admin, id, { type: "TEXT", text: SECRET }).expect(500);
      await admin.delete(`/v1/conversations/${id}`).expect(204);
    });

    const outbox = await asOwner(
      owner.organizationId,
      "select row_to_json(o)::text as row from outbox o",
    );
    const entries = await entriesBy(admin.id);
    expect(lines).not.toBe("");
    expect(JSON.stringify(outbox)).toContain("remove-conversation");
    expect(entries.length).toBeGreaterThan(0);
    for (const place of [
      lines,
      JSON.stringify(outbox),
      JSON.stringify(entries),
    ])
      expect(place).not.toContain(SECRET);
  });
});
