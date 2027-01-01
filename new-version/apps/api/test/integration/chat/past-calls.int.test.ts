import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { CallMessages } from "@/contexts/chat/features/messages/index.js";
import type { PastCallResponse } from "@/contexts/chat/features/past-calls/application/past-call.service.js";
import type { MessageCall } from "@/contexts/chat/shared/message.js";
import type { Page } from "@/shared/http/page.js";
import {
  add,
  type ChatApp,
  direct,
  group,
  history,
  remove,
  startChat,
  write,
} from "../../support/chat/chat.js";
import type { Member } from "../../support/people.js";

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

/** A call that ended, as `calls` writes it. Gives its ID. */
async function ended(
  caller: { id: string; organizationId: string },
  conversationId: string,
  values: Partial<MessageCall> = {},
): Promise<string> {
  const call: MessageCall = {
    callId: randomUUID(),
    video: false,
    outcome: "COMPLETED",
    durationSeconds: 65,
    recorded: false,
    ...values,
  };
  await test.app.get(CallMessages).write({
    organizationId: caller.organizationId,
    conversationId,
    callerUserId: caller.id,
    call,
  });
  return call.callId;
}

async function list(who: Member, query = ""): Promise<Page<PastCallResponse>> {
  const answer = await who.get(`/v1/past-calls${query}`).expect(200);
  return answer.body as Page<PastCallResponse>;
}

const callsOf = async (who: Member, query = "") =>
  (await list(who, query)).items.map(({ call }) => call.callId);

describe("the list of the calls that are over", () => {
  it("has those of all conversations, the newest first, page after page", async () => {
    const two = await direct(owner, member);
    const team = await group(owner, [member]);
    await write(owner, two.id, "Not a call");
    const first = await ended(owner, two.id);
    const second = await ended(member, team.id, { video: true });
    const third = await ended(owner, two.id, { recorded: true });

    const page = await list(member, "?limit=2");
    const next = await list(member, `?limit=2&cursor=${page.nextCursor ?? ""}`);

    expect(page.items.map(({ call }) => call.callId)).toEqual([third, second]);
    expect(next.items.map(({ call }) => call.callId)).toEqual([first]);
    expect(next.nextCursor).toBeUndefined();
    const { items } = await history(member, two.id);
    expect(page.items[0]).toEqual({
      id: items.at(-1)?.id,
      endedAt: items.at(-1)?.createdAt,
      startedBy: items.at(-1)?.sender,
      call: items.at(-1)?.call,
      conversation: {
        id: two.id,
        type: "DIRECT",
        // The owner started the newest one.
        otherMember: items.at(-1)?.sender,
      },
    });
    expect(page.items[1]?.conversation).toEqual({
      id: team.id,
      type: "GROUP",
      name: "Team",
    });
  });

  it("gives as missed only what nobody answered and somebody else started", async () => {
    const { id } = await direct(owner, member);
    const missed = await ended(owner, id, { outcome: "MISSED" });
    await ended(member, id, { outcome: "MISSED" });
    await ended(owner, id);

    expect(await callsOf(member, "?missed=true")).toEqual([missed]);
    expect(await callsOf(member, "?missed=false")).toHaveLength(3);
  });

  it("has no call of a deleted message", async () => {
    const { id } = await direct(owner, member);
    await ended(owner, id);
    const [made] = (await history(owner, id)).items;
    await owner.delete(`/v1/messages/${made?.id ?? ""}`).expect(204);

    expect(await callsOf(member)).toEqual([]);
  });

  it("has nothing from before somebody joined", async () => {
    const team = await group(owner, []);
    await ended(owner, team.id);
    await add(owner, team.id, [member]).expect(200);
    const after = await ended(owner, team.id);

    expect(await callsOf(member)).toEqual([after]);
    expect(await callsOf(owner)).toHaveLength(2);
  });

  it("has nothing of a group that somebody left, and nothing of others", async () => {
    const outsider = await test.people.member("owner", owner);
    const team = await group(owner, [member]);
    await ended(owner, team.id);
    expect(await callsOf(member)).toHaveLength(1);

    await remove(member, team.id, member).expect(204);

    expect(await callsOf(member)).toEqual([]);
    expect(await callsOf(outsider)).toEqual([]);
  });

  it("has nothing of another organization", async () => {
    const stranger = await test.people.member("owner");
    const friend = await test.people.member("member", stranger);
    const { id } = await direct(stranger, friend);
    const theirs = await ended(stranger, id);
    const own = await group(owner, [member]);
    const mine = await ended(owner, own.id);

    expect(await callsOf(owner)).toEqual([mine]);
    expect(await callsOf(stranger)).toEqual([theirs]);
  });

  it("keeps a direct conversation with somebody who left, and has no name for an erased account", async () => {
    const { id } = await direct(owner, member);
    await ended(member, id);
    await owner.delete(`/v1/members/${member.id}`).expect(204);
    const team = await group(owner, []);
    const gone = { id: randomUUID(), organizationId: owner.organizationId };
    await ended(gone, team.id);

    const { items } = await list(owner);

    expect(items[0]?.startedBy).toEqual({ userId: gone.id, name: "" });
    expect(items[1]?.conversation.otherMember?.userId).toBe(member.id);
  });

  it("refuses what isn't a cursor or a yes or no", async () => {
    await owner.get("/v1/past-calls?cursor=abc").expect(400);
    await owner.get("/v1/past-calls?missed=maybe").expect(400);
  });
});
