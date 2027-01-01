import type { Redis } from "ioredis";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { LiveConversations } from "@/shared/live/live-conversations.js";
import type { LiveMessage } from "@/shared/live/live-message.js";
import { LiveSender } from "@/shared/live/live-sender.js";
import { MEMORY_STORE } from "@/shared/memory/memory.module.js";
import {
  connect,
  type LiveClient,
  SOON,
} from "../../support/live/live-client.js";
import {
  type LiveApp,
  QUICK,
  startLiveApp,
} from "../../support/live/live-app.js";
import {
  type SecondCopy,
  startSecondCopy,
} from "../../support/live/second-copy.js";
import type { Member } from "../../support/people.js";

const message = (type: string): LiveMessage => ({ type, body: {} });
const presenceOf = (client: LiveClient, { id }: Member) =>
  client
    .of("PRESENCE_CHANGED")
    .map(
      (body) =>
        (body as { presence: { userId: string; online: boolean } }).presence,
    )
    .filter(({ userId }) => userId === id)
    .map(({ online }) => online);

let test: LiveApp;
let copy: SecondCopy;
beforeAll(async () => {
  test = await startLiveApp(QUICK);
  copy = await startSecondCopy(QUICK);
}, 120_000);
afterAll(async () => {
  await copy.kill();
  await test.app.close();
});

describe("two organizations on two copies of the app", () => {
  let mia: Member;
  let tom: Member;
  let eve: Member;
  /** Mia and Tom work together, and Eve somewhere else. Each of them is on both copies. */
  let clients: Record<"mia" | "tom" | "eve", LiveClient[]>;
  beforeAll(async () => {
    mia = await test.people.member("owner");
    tom = await test.people.member("member", mia);
    eve = await test.people.member("owner");
    const both = async (who: Member) =>
      Promise.all([connect(test.address, who), connect(copy.address, who)]);
    clients = {
      mia: await both(mia),
      tom: await both(tom),
      eve: await both(eve),
    };
  });
  afterAll(() => {
    for (const client of Object.values(clients).flat()) client.leave();
  });

  /** Waits until everybody has everything that was sent before, and says how often each of them got the message. */
  const countsOf = async (type: string) => {
    const live = test.app.get(LiveSender);
    for (const { organizationId } of [mia, eve])
      // oxlint-disable-next-line no-await-in-loop -- two
      await live.toOrganization(organizationId, message(`AFTER_${type}`));
    return Promise.all(
      [...clients.mia, ...clients.tom, ...clients.eve].map(async (client) => {
        await client.hears(`AFTER_${type}`);
        return client.of(type).length;
      }),
    );
  };

  it("a message for an organization reaches all of it, and nobody else", async () => {
    await test.app
      .get(LiveSender)
      .toOrganization(mia.organizationId, message("ALL"));

    expect(await countsOf("ALL")).toEqual([1, 1, 1, 1, 0, 0]);
  });

  it("the sender can be left out, on every device", async () => {
    await test.app
      .get(LiveSender)
      .toOrganization(mia.organizationId, message("OTHERS"), {
        exceptUserId: mia.id,
      });

    expect(await countsOf("OTHERS")).toEqual([0, 0, 1, 1, 0, 0]);
  });

  it("a message for people reaches them only in the organization that it is for", async () => {
    await test.app
      .get(LiveSender)
      .toPeople(mia.organizationId, [tom.id, eve.id], message("SOME"));

    expect(await countsOf("SOME")).toEqual([0, 0, 1, 1, 0, 0]);
  });

  it("a conversation is heard from entering it until leaving it", async () => {
    const live = test.app.get(LiveSender);
    const rooms = test.app.get(LiveConversations);
    const [organizationId, conversationId] = [
      mia.organizationId,
      crypto.randomUUID(),
    ];
    const say = async (type: string, organization = organizationId) =>
      live.toConversation(organization, conversationId, message(type));

    await say("BEFORE");
    await rooms.enter(organizationId, conversationId, [mia.id, tom.id, eve.id]);
    await say("INSIDE");
    await say("ELSEWHERE", eve.organizationId);
    await rooms.leave(organizationId, conversationId, [tom.id]);
    await say("WITHOUT_TOM");
    await rooms.close(organizationId, conversationId);
    await say("CLOSED");

    expect(await countsOf("CLOSED")).toEqual([0, 0, 0, 0, 0, 0]);
    expect(await countsOf("BEFORE")).toEqual([0, 0, 0, 0, 0, 0]);
    expect(await countsOf("ELSEWHERE")).toEqual([0, 0, 0, 0, 0, 0]);
    expect(await countsOf("INSIDE")).toEqual([1, 1, 1, 1, 0, 0]);
    expect(await countsOf("WITHOUT_TOM")).toEqual([1, 1, 0, 0, 0, 0]);
  });
});

describe("one person on two copies of the app", () => {
  it("is told once when they come, and once when they go", async () => {
    const mia = await test.people.member("owner");
    const tom = await test.people.member("member", mia);
    const hers = await connect(test.address, mia);

    const here = await connect(test.address, tom);
    const there = await connect(copy.address, tom);
    here.leave();
    await there.send("NOBODY_SEND", {});
    there.leave();

    await expect.poll(() => presenceOf(hers, tom), SOON).toEqual([true, false]);
    hers.leave();
  });

  it("hears on one copy what ended on the other", async () => {
    const mia = await test.people.member("owner");
    const there = await connect(copy.address, mia);

    await mia.post("/api/auth/sign-out").expect(200);

    expect(await there.ended()).toEqual({ reason: "SIGNED_OUT" });
  });
});

/** Starting a copy takes longer than a whole test should. */
const WITH_A_START = 60_000;

describe("a copy of the app that ends", () => {
  it(
    "in order says goodbye, and its people stay online",
    async () => {
      const other = await startSecondCopy(QUICK);
      const mia = await test.people.member("owner");
      const tom = await test.people.member("member", mia);
      const hers = await connect(test.address, mia);
      const his = await connect(other.address, tom);
      await vi.waitFor(() => {
        expect(presenceOf(hers, tom)).toEqual([true]);
      }, SOON);

      const code = await other.stop();
      const again = await connect(copy.address, tom);

      expect(await his.ended()).toEqual({ reason: "SERVER_STOPPING" });
      expect(code).toBe(0);
      expect(presenceOf(hers, tom)).toEqual([true]);
      again.leave();
      hers.leave();
    },
    WITH_A_START,
  );

  it(
    "without a word leaves nobody online for longer than it should",
    async () => {
      const other = await startSecondCopy(QUICK);
      const mia = await test.people.member("owner");
      const tom = await test.people.member("member", mia);
      const hers = await connect(test.address, mia);
      const his = await connect(other.address, tom);

      await other.kill();

      await expect
        .poll(() => presenceOf(hers, tom), SOON)
        .toEqual([true, false]);
      const body = (await mia.get(`/v1/presences?userId=${tom.id}`))
        .body as object;
      expect(body).toMatchObject({ items: [{ online: false }] });
      const { lastSeenAt = "" } =
        (body as { items: { lastSeenAt?: string }[] }).items[0] ?? {};
      expect(Date.now() - Date.parse(lastSeenAt)).toBeLessThan(20_000);
      his.leave();
      hers.leave();
    },
    WITH_A_START,
  );
});

describe("open connections over long polling", () => {
  it(
    "don't use up the limit for open requests",
    async () => {
      const busy = await startSecondCopy(QUICK, {
        OVERLOAD_OPEN_REQUESTS: "2",
      });
      const mia = await test.people.member("owner");
      const clients = await Promise.all(
        Array.from({ length: 6 }, async () =>
          connect(busy.address, mia, { transport: "polling" }),
        ),
      );

      const answer = await fetch(`${busy.address}/v1/me`);

      expect(answer.status).toBe(401);
      for (const client of clients) client.leave();
      await busy.kill();
    },
    WITH_A_START,
  );
});

describe("what was sent", () => {
  it("isn't kept in Redis", async () => {
    const store = test.app.get<Redis>(MEMORY_STORE);

    expect(await store.xlen("live:messages")).toBeLessThan(5200);
    const [oldest] = await store.xrange("live:messages", "-", "+", "COUNT", 1);

    const time = Number(oldest?.[0].split("-")[0]);
    expect(Date.now() - time).toBeLessThan(6 * 60_000);
  });
});
