import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { MessageResponse } from "@/contexts/chat/shared/message.js";
import {
  add,
  direct,
  group,
  history,
  remove,
  write,
} from "../../support/chat/chat.js";
import {
  type Answer,
  connect,
  type LiveClient,
} from "../../support/live/live-client.js";
import { type LiveApp, startLiveApp } from "../../support/live/live-app.js";
import type { Member } from "../../support/people.js";

let test: LiveApp;
let owner: Member;
let member: Member;
/** In the organization, and in none of the conversations. */
let outside: Member;
/** The owner of another organization. */
let stranger: Member;
let clients: LiveClient[];
beforeAll(async () => {
  test = await startLiveApp();
});
afterAll(async () => test.app.close());
beforeEach(async () => {
  owner = await test.people.member("owner");
  member = await test.people.member("member", owner);
  outside = await test.people.member("admin", owner);
  stranger = await test.people.member("owner");
  clients = [];
  return () => {
    for (const client of clients) client.leave();
  };
});

const device = async (who: Member) => {
  const client = await connect(test.address, who);
  clients.push(client);
  return client;
};
/** Everything about the chat that came, without who is online. */
const chatOf = ({ got }: LiveClient) =>
  got.filter(({ type }) => type !== "READY" && type !== "PRESENCE_CHANGED");
const typesOf = (client: LiveClient) => chatOf(client).map(({ type }) => type);
const codeOf = ({ problem }: Answer) =>
  `${String(problem?.status)} ${String(problem?.code)}`;
const text = (words: string) => ({
  clientMessageId: randomUUID(),
  type: "TEXT",
  text: words,
});
/**
 * Waits until everything that was sent before has arrived: all of it goes through one stream, in its order. So what hasn't come by then never
 * comes.
 */
async function settled(...people: readonly [Member, LiveClient][]) {
  for (const [who, client] of people) {
    const before = client.of("CONVERSATION_CHANGED").length;
    // oxlint-disable-next-line no-await-in-loop -- one after the other
    await group(who, []);
    // oxlint-disable-next-line no-await-in-loop
    await client.hears("CONVERSATION_CHANGED", before + 1);
  }
}

describe("a message over the live connection", () => {
  it("is answered as over HTTP, and everybody in the conversation hears it on every device, and nobody else", async () => {
    const { id } = await direct(owner, member);
    const [mine, other] = [await device(owner), await device(owner)];
    const his = await device(member);
    const nobody = [await device(outside), await device(stranger)] as const;

    const answer = await mine.send("MESSAGE_SEND", {
      conversationId: id,
      message: text("Silav"),
    });

    const { message } = answer as unknown as { message: MessageResponse };
    expect(answer).toMatchObject({ ok: true, message: { number: 1 } });
    for (const client of [mine, other, his])
      // oxlint-disable-next-line no-await-in-loop -- one after the other
      expect(await client.hears("MESSAGE_CREATED")).toEqual([{ message }]);
    expect((await history(member, id)).items).toEqual([message]);
    await settled([outside, nobody[0]], [stranger, nobody[1]]);
    for (const client of nobody)
      expect(typesOf(client)).toEqual(["CONVERSATION_CHANGED"]);
  });

  it("is refused with the same codes", async () => {
    const { id } = await group(owner, [member], "CHANNEL");
    const his = await device(member);
    const send = async (client: LiveClient, message: object) =>
      codeOf(
        await client.send("MESSAGE_SEND", { conversationId: id, message }),
      );

    expect(await send(his, text("Hi"))).toBe("403 CONVERSATION_READ_ONLY");
    expect(await send(await device(outside), text("Hi"))).toBe(
      "404 CONVERSATION_NOT_FOUND",
    );
    expect(await send(await device(stranger), text("Hi"))).toBe(
      "404 CONVERSATION_NOT_FOUND",
    );
    expect(await send(his, text(" "))).toBe("400 VALIDATION_FAILED");
    expect(await send(his, { ...text("Hi"), more: 1 })).toBe(
      "400 VALIDATION_FAILED",
    );
    const without = await his.send("MESSAGE_SEND", { conversationId: id });
    expect(codeOf(without)).toBe("400 VALIDATION_FAILED");
  });

  it("counts together with those over HTTP", async () => {
    const { id } = await direct(owner, member);
    const mine = await device(owner);
    for (let sent = 0; sent < 30; sent += 1) {
      // oxlint-disable-next-line no-await-in-loop -- in their order
      await write(owner, id, "Hi");
      // oxlint-disable-next-line no-await-in-loop
      const answer = await mine.send("MESSAGE_SEND", {
        conversationId: id,
        message: text("Hi"),
      });
      expect(answer.ok).toBe(true);
    }

    const answer = await mine.send("MESSAGE_SEND", {
      conversationId: id,
      message: text("Hi"),
    });

    expect(codeOf(answer)).toBe("429 RATE_LIMITED");
  });
});

describe("receipts, typing and asking for attention", () => {
  it("are heard by the people in the conversation, and by nobody else", async () => {
    const { id } = await direct(owner, member);
    await write(owner, id, "Hi");
    const [mine, his] = [await device(owner), await device(member)];
    const nobody = [await device(outside), await device(stranger)] as const;
    const about = { conversationId: id };

    const answers = [
      await his.send("RECEIPT_SEND", { ...about, receipt: { readNumber: 1 } }),
      await his.send("TYPING_SEND", { ...about, typing: true }),
      await his.send("POKE_SEND", about),
    ];

    expect(answers).toEqual([{ ok: true }, { ok: true }, { ok: true }]);
    await mine.hears("POKED");
    const person = { userId: member.id, name: "Mia Test" };
    expect(chatOf(mine)).toMatchObject([
      {
        type: "RECEIPT_CHANGED",
        body: { receipt: { userId: member.id, readByAllNumber: 1 } },
      },
      { type: "TYPING_CHANGED", body: { ...about, person, typing: true } },
      { type: "POKED", body: { ...about, person } },
    ]);
    await settled([outside, nobody[0]], [stranger, nobody[1]]);
    for (const client of nobody)
      expect(typesOf(client)).toEqual(["CONVERSATION_CHANGED"]);
    expect(typesOf(his)).not.toContain("TYPING_CHANGED");
  });

  it("are refused for everybody outside, as for a conversation that doesn't exist", async () => {
    const { id } = await direct(owner, member);
    const mine = await device(owner);
    const all = async (client: LiveClient, conversationId: string) => [
      await client.send("RECEIPT_SEND", {
        conversationId,
        receipt: { readNumber: 1 },
      }),
      await client.send("TYPING_SEND", { conversationId, typing: true }),
      await client.send("POKE_SEND", { conversationId }),
    ];

    const refused = [
      ...(await all(await device(outside), id)),
      ...(await all(await device(stranger), id)),
      ...(await all(mine, randomUUID())),
    ];

    expect(refused.map(codeOf)).toEqual(
      refused.map(() => "404 CONVERSATION_NOT_FOUND"),
    );
    expect(chatOf(mine)).toEqual([]);
  });
});

describe("somebody who was removed from a group", () => {
  it("hears that, and nothing of it any more, also not who writes", async () => {
    const { id } = await group(owner, [member, outside]);
    const [mine, his] = [await device(owner), await device(member)];
    const stays = await device(outside);

    await remove(owner, id, member).expect(204);
    await write(owner, id, "without you");
    await mine.send("TYPING_SEND", { conversationId: id, typing: true });
    await stays.send("RECEIPT_SEND", {
      conversationId: id,
      receipt: { readNumber: 1 },
    });

    expect(await stays.hears("TYPING_CHANGED")).toHaveLength(1);
    await mine.hears("RECEIPT_CHANGED");
    expect(typesOf(stays)).toContain("MESSAGE_CREATED");
    await his.hears("CONVERSATION_REMOVED");
    await direct(member, owner);
    await his.hears("CONVERSATION_CHANGED");
    expect(typesOf(his)).toEqual([
      "CONVERSATION_REMOVED",
      "CONVERSATION_CHANGED",
    ]);
    const typing = await his.send("TYPING_SEND", {
      conversationId: id,
      typing: true,
    });
    expect(codeOf(typing)).toBe("404 CONVERSATION_NOT_FOUND");
  });
});

describe("somebody who was added to a group", () => {
  it("hears from then on who writes, without connecting again, and never what was before", async () => {
    const { id } = await group(owner, []);
    const old = await write(owner, id, "from-before");
    const [mine, his] = [await device(owner), await device(member)];

    await add(owner, id, [member]).expect(200);
    await his.hears("CONVERSATION_CHANGED");
    await mine.send("TYPING_SEND", { conversationId: id, typing: true });
    await write(owner, id, "yes", old.id);

    await his.hears("TYPING_CHANGED");
    await his.hears("MESSAGE_CREATED");
    expect(JSON.stringify(his.got)).toContain("yes");
    expect(JSON.stringify(his.got)).not.toContain("from-before");
  });
});

describe("a group that is deleted", () => {
  it("is gone for everybody in it", async () => {
    const { id } = await group(owner, [member]);
    const [his, theirs] = [await device(member), await device(outside)];

    await owner.delete(`/v1/conversations/${id}`).expect(204);

    expect(await his.hears("CONVERSATION_REMOVED")).toEqual([
      { conversationId: id },
    ]);
    await settled([outside, theirs]);
    expect(theirs.of("CONVERSATION_REMOVED")).toEqual([]);
  });
});
