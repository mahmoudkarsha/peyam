import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { MessageResponse } from "@/contexts/chat/shared/message.js";
import {
  type ChatApp,
  direct,
  group,
  history,
  post,
  seen,
  startChat,
  write,
  writeAll,
} from "../../../support/chat/chat.js";
import { outcomeOf } from "../../../support/organizations/members.js";
import type { Member } from "../../../support/people.js";

let test: ChatApp;
let owner: Member;
let member: Member;
let id: string;
beforeAll(async () => {
  test = await startChat();
});
afterAll(async () => test.app.close());
beforeEach(async () => {
  owner = await test.people.member("owner");
  member = await test.people.member("member", owner);
  ({ id } = await direct(owner, member));
  test.live.forget();
});

describe("a new message", () => {
  it("is stored with its number, and both hear of it", async () => {
    const clientMessageId = randomUUID();

    const answer = await post(owner, id, {
      clientMessageId,
      type: "TEXT",
      text: "Silav 👋",
    });

    const message = answer.body as MessageResponse;
    expect(answer.status).toBe(201);
    expect(answer.headers["location"]).toBe(`/v1/messages/${message.id}`);
    expect(message).toMatchObject({
      clientMessageId,
      conversationId: id,
      number: 1,
      type: "TEXT",
      text: "Silav 👋",
      sender: { userId: owner.id, name: "Mia Test" },
    });
    const news = [{ type: "MESSAGE_CREATED", body: { message } }];
    expect(test.live.takeOf(member.id)).toEqual(news);
    expect(test.live.takeOf(owner.id)).toEqual(news);
  });

  it("is unread for the other one, and read by whoever wrote it", async () => {
    await writeAll(owner, id, ["one", "two"]);

    expect(await seen(member, id)).toMatchObject({
      lastNumber: 2,
      unreadCount: 2,
      myReadNumber: 0,
      lastMessage: { text: "two" },
    });
    expect(await seen(owner, id)).toMatchObject({
      unreadCount: 0,
      myReadNumber: 2,
      readByAllNumber: 0,
    });
  });

  it("gets a number without gaps when many write at the same moment", async () => {
    const taken = randomUUID();
    await post(owner, id, { clientMessageId: taken, type: "LIKE" }).expect(201);
    const other = await direct(
      owner,
      await test.people.member("member", owner),
    );

    await Promise.all([
      ...Array.from({ length: 12 }, async (_, index) =>
        write(index % 2 === 0 ? owner : member, id, String(index)),
      ),
      // They fail in between, and take no number with them.
      ...[1, 2, 3].map(async () =>
        post(member, id, { clientMessageId: taken, type: "LIKE" }).expect(409),
      ),
      post(owner, other.id, { clientMessageId: taken, type: "LIKE" }).expect(
        409,
      ),
    ]);

    const { items } = await history(owner, id, "?limit=100");
    expect(items.map(({ number }) => number)).toEqual(
      Array.from({ length: 13 }, (_, index) => index + 1),
    );
  });
});

describe("the same message again", () => {
  it("is the stored one, also at the same moment, and nobody hears of it twice", async () => {
    const values = { clientMessageId: randomUUID(), type: "TEXT", text: "Hi" };
    const send = async () =>
      (await post(owner, id, values).expect(201)).body as MessageResponse;

    const sent = await Promise.all([send(), send(), send()]);
    sent.push(await send());

    expect(new Set(sent.map((message) => message.id)).size).toBe(1);
    expect((await seen(owner, id)).lastNumber).toBe(1);
    expect(test.live.typesOf(member.id)).toEqual(["MESSAGE_CREATED"]);
  });

  it("says nothing of a message of somebody else", async () => {
    const clientMessageId = randomUUID();
    await post(owner, id, { clientMessageId, type: "LIKE" }).expect(201);

    const answer = await post(member, id, { clientMessageId, type: "LIKE" });

    expect(outcomeOf(answer)).toBe("409 MESSAGE_CLIENT_ID_TAKEN");
    const other = await test.people.member("owner");
    const theirs = await group(other, []);
    await post(other, theirs.id, { clientMessageId, type: "LIKE" }).expect(201);
  });
});

describe("what a message says", () => {
  it("has at most 10,000 characters, and isn't empty", async () => {
    const send = async (text?: string) =>
      (await post(owner, id, { type: "TEXT", text })).status;

    expect(await send("x".repeat(10_000))).toBe(201);
    expect(await send("x".repeat(10_001))).toBe(400);
    expect(await send("")).toBe(400);
    expect(await send("  \n")).toBe(400);
    expect(await send()).toBe(400);
  });

  it("can be a file of one's own that is ready", async () => {
    const file = test.files.add(owner.id);
    const picture = test.files.add(owner.id, "CONVERSATION_PICTURE");
    const theirs = test.files.add(member.id);
    const send = (fileId: string) =>
      post(owner, id, { type: "IMAGE", fileId, text: "look" });

    const sent = await send(file.id).expect(201);

    expect(sent.body).toMatchObject({ type: "IMAGE", file, text: "look" });
    expect(outcomeOf(await send(theirs.id))).toBe("422 FILE_NOT_USABLE");
    expect(outcomeOf(await send(picture.id))).toBe("422 FILE_NOT_USABLE");
    expect((await seen(owner, id)).lastNumber).toBe(1);
  });

  it("is never a call: only the server writes those", async () => {
    expect((await post(owner, id, { type: "CALL" })).status).toBe(400);
  });
});

describe("an answer to a message", () => {
  it("quotes one of the same conversation", async () => {
    const question = await write(member, id, "when?");

    const answer = await write(owner, id, "now", question.id);

    expect(answer.replyTo).toMatchObject({
      id: question.id,
      number: 1,
      text: "when?",
      sender: { userId: member.id },
    });
  });

  it("never quotes one of another conversation", async () => {
    const other = await group(owner, []);
    const secret = await write(owner, other.id, "secret");

    const answers = await Promise.all(
      [secret.id, randomUUID()].map(async (replyToMessageId) =>
        post(owner, id, { type: "TEXT", text: "so", replyToMessageId }),
      ),
    );

    expect(answers.map(outcomeOf)).toEqual([
      "422 MESSAGE_QUOTE_NOT_FOUND",
      "422 MESSAGE_QUOTE_NOT_FOUND",
    ]);
  });
});

describe("a channel", () => {
  it("is written by its admins and read by everybody", async () => {
    const channel = await group(owner, [member], "CHANNEL");

    await write(owner, channel.id, "news");

    expect(outcomeOf(await post(member, channel.id, { type: "LIKE" }))).toBe(
      "403 CONVERSATION_READ_ONLY",
    );
    expect((await history(member, channel.id)).items).toHaveLength(1);
  });
});

describe("the history", () => {
  it("is read in both directions, the lowest number first", async () => {
    await writeAll(owner, id, ["1", "2", "3", "4", "5"]);
    const read = async (query: string) => {
      const { items, hasMore } = await history(member, id, query);
      return [items.map(({ text }) => text).join(""), hasMore];
    };

    expect(await read("?limit=2")).toEqual(["45", true]);
    expect(await read("?limit=2&beforeNumber=4")).toEqual(["23", true]);
    expect(await read("?limit=2&beforeNumber=2")).toEqual(["1", false]);
    expect(await read("?limit=2&afterNumber=2")).toEqual(["34", true]);
    expect(await read("?limit=2&afterNumber=0")).toEqual(["12", true]);
    expect(await read("?afterNumber=1&beforeNumber=5&limit=2")).toEqual([
      "23",
      true,
    ]);
    expect(await read("?afterNumber=5")).toEqual(["", false]);
  });
});

describe("somebody who sends very much", () => {
  it("is slowed down", async () => {
    const answers = await Promise.all(
      Array.from({ length: 62 }, async () => post(owner, id, { type: "LIKE" })),
    );

    const refused = answers.filter(({ status }) => status === 429);
    expect(refused).toHaveLength(2);
    expect(Number(refused[0]?.headers["retry-after"])).toBeGreaterThan(0);
    expect((await seen(owner, id)).lastNumber).toBe(60);
  });
});
