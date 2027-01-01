import { createHash } from "node:crypto";
import type { Redis } from "ioredis";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ConnectionRegister } from "@/shared/live/connections/connection-register.js";
import { RateLimiter } from "@/shared/rate-limits/rate-limiter.js";
import { MEMORY_STORE } from "@/shared/memory/memory.module.js";
import {
  connect,
  knock,
  LiveClient,
  refusalOf,
  ticketOf,
} from "../../support/live/live-client.js";
import { type LiveApp, startLiveApp } from "../../support/live/live-app.js";
import { logged } from "../../support/logged.js";
import { WEB } from "../../support/requests.js";

let test: LiveApp;
let store: Redis;
beforeAll(async () => {
  test = await startLiveApp();
  store = test.app.get<Redis>(MEMORY_STORE);
});
afterAll(async () => test.app.close());

/** Where Redis keeps it. */
const keyOf = (ticket: string) =>
  `live:ticket:${createHash("sha256").update(ticket).digest("hex")}`;
const INVALID = { code: "LIVE_TICKET_INVALID", status: 401 };

describe("a live ticket", () => {
  it("says where to connect, and for how long it works", async () => {
    const mia = await test.people.member("member");

    const answer = await mia.post("/v1/live-tickets").expect(201);

    const { url, ticket, expiresAt } = answer.body as Record<string, string>;
    expect(url).toBe("http://api.test");
    expect(ticket).toMatch(/^[\w-]{43}$/);
    const seconds = (Date.parse(expiresAt ?? "") - Date.now()) / 1000;
    expect(seconds).toBeGreaterThan(50);
    expect(seconds).toBeLessThanOrEqual(60);
    expect(answer.get("Location")).toBe("/v1/live");
  });

  it("is in Redis only as a hash, and goes by itself after a minute", async () => {
    const mia = await test.people.member("member");
    const ticket = await ticketOf(mia);

    const stored = (await store.get(keyOf(ticket))) ?? "";

    expect(JSON.parse(stored)).toMatchObject({ userId: mia.id });
    expect(stored).not.toContain(ticket);
    expect(await store.exists(`live:ticket:${ticket}`)).toBe(0);
    const lives = await store.pttl(keyOf(ticket));
    expect(lives).toBeGreaterThan(0);
    expect(lives).toBeLessThanOrEqual(60_000);
  });

  it("opens one connection", async () => {
    const mia = await test.people.member("member");
    const ticket = await ticketOf(mia);
    const first = new LiveClient(knock(test.address, ticket));
    await first.hears("READY");

    const refused = await refusalOf(knock(test.address, ticket));

    expect(refused).toMatchObject(INVALID);
    first.leave();
  });

  it("lets in only one of many who come with it at the same moment", async () => {
    const mia = await test.people.member("member");
    const ticket = await ticketOf(mia);
    const sockets = Array.from({ length: 5 }, () =>
      knock(test.address, ticket),
    );

    const outcomes = await Promise.all(
      sockets.map(
        async (socket) =>
          new Promise<string>((resolve) => {
            socket.once("connect", () => {
              resolve("in");
            });
            socket.once("connect_error", () => {
              resolve("out");
            });
          }),
      ),
    );

    expect(outcomes.filter((outcome) => outcome === "in")).toHaveLength(1);
    for (const socket of sockets) socket.disconnect();
  });

  it("doesn't work any more when its time is over", async () => {
    const mia = await test.people.member("member");
    const ticket = await ticketOf(mia);
    await store.pexpire(keyOf(ticket), 0);

    expect(await refusalOf(knock(test.address, ticket))).toMatchObject(INVALID);
  });

  it("doesn't work when its login has ended since", async () => {
    const mia = await test.people.member("member");
    const ticket = await ticketOf(mia);
    await mia.post("/api/auth/sign-out").expect(200);

    expect(await refusalOf(knock(test.address, ticket))).toMatchObject(INVALID);
  });

  it.each([undefined, "", "nobody-has-this", 7, { a: 1 }, "x".repeat(43)])(
    "is refused when it is %o",
    async (ticket) => {
      expect(await refusalOf(knock(test.address, ticket))).toMatchObject(
        INVALID,
      );
    },
  );

  it("is never read from the address", async () => {
    const mia = await test.people.member("member");
    const ticket = await ticketOf(mia);

    const socket = knock(`${test.address}?ticket=${ticket}`, undefined);

    expect(await refusalOf(socket)).toMatchObject(INVALID);
  });

  it("isn't in a log, and neither is the session", async () => {
    const mia = await test.people.member("member");
    const first = await ticketOf(mia);
    let ticket = first;

    const lines = await logged(async () => {
      const client = new LiveClient(knock(test.address, ticket));
      await client.hears("READY");
      await refusalOf(knock(test.address, ticket));
      ticket = await ticketOf(mia);
      const headers = { Origin: "https://evil.test", Cookie: mia.session };
      await refusalOf(knock(test.address, ticket, { headers }));
      client.leave();
    });

    // Something was logged at all.
    expect(lines).toContain("access_denied");
    expect(lines).not.toContain(first);
    expect(lines).not.toContain(ticket);
    expect(lines).not.toContain(mia.session);
    expect(lines).not.toContain(decodeURIComponent(mia.session));
  });
});

describe("who gets no ticket", () => {
  it("is a stranger", async () => {
    await test.stranger({ Origin: WEB }).post("/v1/live-tickets").expect(401);
  });

  it("is a super admin, also one who is a member", async () => {
    const owner = await test.people.member("owner");
    const admin = await test.people.superAdmin();
    await admin.post("/v1/live-tickets").expect(403);

    const both = await test.people.join(admin, owner.organizationId, "owner");

    await both.post("/v1/live-tickets").expect(403);
  });

  it("is somebody with ten connections", async () => {
    const mia = await test.people.member("member");
    const clients = await Promise.all(
      Array.from({ length: 10 }, async () => connect(test.address, mia)),
    );

    const body = (await mia.post("/v1/live-tickets").expect(429))
      .body as object;

    expect(body).toMatchObject({ code: "LIVE_CONNECTION_LIMIT_REACHED" });
    clients[0]?.leave();
    await expect
      .poll(async () => (await mia.post("/v1/live-tickets")).status)
      .toBe(201);
    for (const client of clients) client.leave();
  });

  it("is somebody who asks all the time", async () => {
    const mia = await test.people.member("member");
    for (let count = 0; count < 60; count++)
      // oxlint-disable-next-line no-await-in-loop -- one after the other, as a broken app would
      await mia.post("/v1/live-tickets").expect(201);

    const body = (await mia.post("/v1/live-tickets").expect(429))
      .body as object;

    expect(body).toMatchObject({ code: "RATE_LIMITED" });
  });
});

describe("the places for connections", () => {
  it("are counted for the whole organization too", async () => {
    const register = test.app.get(ConnectionRegister);
    const organizationId = crypto.randomUUID();
    const open = async () =>
      register.open(
        {
          id: crypto.randomUUID(),
          organizationId,
          userId: crypto.randomUUID(),
        },
        { ofPerson: 10, ofOrganization: 2 },
      );

    expect([await open(), await open(), await open()]).toEqual([
      true,
      true,
      false,
    ]);
  });
});

describe("where a connection comes from", () => {
  it("is counted, and an address that tries too often gets nothing more", async () => {
    const limiter = test.app.get(RateLimiter);
    const tries = async (address: string) => {
      const socket = knock(test.address, undefined, {
        headers: { Origin: WEB, "X-Forwarded-For": address },
      });
      return refusalOf(socket);
    };
    for (let count = 0; count < 600; count++)
      // oxlint-disable-next-line no-await-in-loop -- as the tries come
      await limiter.count("live-address:20.9.9.9", 60_000);

    expect(await tries("20.9.9.8")).toMatchObject(INVALID);
    // Refused before the ticket was looked at, so without a reason.
    expect(await tries("20.9.9.9")).toBeUndefined();
  });

  it.each(["https://evil.test", "http://web.test.evil.test", "null"])(
    "is refused when it is %s",
    async (Origin) => {
      const mia = await test.people.member("member");
      const ticket = await ticketOf(mia);

      const socket = knock(test.address, ticket, { headers: { Origin } });

      expect(await refusalOf(socket)).toMatchObject({
        code: "LIVE_ORIGIN_NOT_ALLOWED",
        status: 403,
      });
    },
  );

  it("may be an app that isn't a browser", async () => {
    const mia = await test.people.member("member");

    const silent = await connect(test.address, mia, { headers: {} });
    const native = await connect(test.address, mia, {
      headers: { Origin: "http://api.test" },
    });

    silent.leave();
    native.leave();
  });
});
