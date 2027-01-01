import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { LiveConnections } from "@/shared/live/connections/live-connections.js";
import { LiveConversations } from "@/shared/live/live-conversations.js";
import { LiveSender } from "@/shared/live/live-sender.js";
import { LiveMessages } from "@/shared/live/messages/live-messages.js";
import { NoteReadingMessage } from "../../support/example-area/features/notes/adapters/driving/live/note-reading.message.js";
import {
  connect,
  type ConnectOptions,
  type LiveClient,
  SOON,
} from "../../support/live/live-client.js";
import { type LiveApp, startLiveApp } from "../../support/live/live-app.js";
import { logged } from "../../support/logged.js";
import type { Member } from "../../support/people.js";

const READING = "NOTE_READING_SEND";
const WAYS = [
  { transport: "websocket" },
  { transport: "polling" },
] as const satisfies ConnectOptions[];

let test: LiveApp;
let mia: Member;
let tom: Member;
beforeAll(async () => {
  test = await startLiveApp();
  test.app.get(LiveMessages).on(
    {
      type: "ADMIN_ONLY",
      needs: "auditLog:read",
      body: NoteReadingMessage,
      limit: { name: "admin-only", count: 5, seconds: 10 },
    },
    () => Promise.reject(new Error("the password is hunter2")),
  );
  mia = await test.people.member("owner");
  tom = await test.people.member("member", mia);
});
afterAll(async () => test.app.close());

const noteOf = async (who: Member) =>
  ((await who.post("/v1/notes", { title: "Bread" })).body as { id: string }).id;
const inRoom = async (who: Member, options?: ConnectOptions) =>
  connect(test.address, who, options);

describe.each(WAYS)("over $transport", (way) => {
  it("READY comes first, and says who and where", async () => {
    const client = await inRoom(mia, way);

    expect(client.got[0]).toEqual({
      type: "READY",
      body: { userId: mia.id, organizationId: mia.organizationId },
    });
    client.leave();
  });

  it("a message goes to its feature, which tells the others", async () => {
    const noteId = await noteOf(mia);
    const [hers, his] = [await inRoom(mia, way), await inRoom(tom, way)];

    expect(await hers.send(READING, { noteId })).toEqual({ ok: true });

    expect(await his.hears("NOTE_READING")).toEqual([
      { noteId, userId: mia.id },
    ]);
    expect(hers.of("NOTE_READING")).toEqual([]);
    hers.leave();
    his.leave();
  });
});

describe("a message that isn't right", () => {
  let client: LiveClient;
  let somebody: Member;
  beforeAll(async () => {
    somebody = await test.people.member("member");
    client = await inRoom(somebody);
  });
  afterAll(() => {
    client.leave();
  });

  it.each([
    [{ noteId: "x" }, [{ field: "noteId", code: "WRONG_FORMAT" }]],
    [
      { noteId: randomUUID(), more: 1 },
      [{ field: "more", code: "UNKNOWN_FIELD" }],
    ],
  ])("%j is answered with what is wrong", async (body, errors) => {
    const answer = await client.send(READING, body);

    expect(answer).toMatchObject({
      ok: false,
      problem: { code: "VALIDATION_FAILED", status: 400, errors },
    });
  });

  it.each([null, "text", 7, [1]])("%j is no message", async (body) => {
    const other = await inRoom(await test.people.member("member"));

    const { problem } = await other.send(READING, body);

    expect(problem?.code).toBe("VALIDATION_FAILED");
    other.leave();
  });

  it("a name that nobody knows is one too, also one of Socket.IO itself", async () => {
    for (const type of ["NOBODY_SEND", "error", "__proto__", "constructor"]) {
      // oxlint-disable-next-line no-await-in-loop -- one after the other
      const { problem } = await client.send(type, {});
      expect(problem?.code).toBe("VALIDATION_FAILED");
    }
    expect(client.socket.connected).toBe(true);
  });

  it("a thing of somebody else isn't there", async () => {
    const noteId = await noteOf(mia);
    const other = await inRoom(await test.people.member("member"));

    const { problem } = await other.send(READING, { noteId });

    expect(problem).toMatchObject({ code: "NOT_FOUND", status: 404 });
    other.leave();
  });

  it("the role has to allow it", async () => {
    const { problem } = await client.send("ADMIN_ONLY", {});

    expect(problem).toMatchObject({ code: "FORBIDDEN", status: 403 });
  });

  it("a failure of ours says nothing about it", async () => {
    const hers = await inRoom(mia);

    const answer = await hers.send("ADMIN_ONLY", { noteId: randomUUID() });

    expect(answer.problem).toMatchObject({ code: "INTERNAL_ERROR" });
    expect(JSON.stringify(answer)).not.toContain("hunter2");
    hers.leave();
  });
});

describe("the limits", () => {
  it("of a message hold for all devices of a person together", async () => {
    const noteId = await noteOf(mia);
    const person = await test.people.member("member", mia);
    const devices = [await inRoom(person), await inRoom(person)];

    const answers = [];
    for (let count = 0; count < 6; count++)
      // oxlint-disable-next-line no-await-in-loop -- in this order
      answers.push(await devices[count % 2]?.send(READING, { noteId }));

    expect(answers.map((answer) => answer?.ok)).toEqual([
      ...Array.from({ length: 5 }, () => true),
      false,
    ]);
    expect(answers[5]?.problem?.code).toBe("RATE_LIMITED");
    for (const device of devices) device.leave();
  });

  it.each(WAYS)(
    "end a connection that sends more than 1 MiB over $transport",
    async (way) => {
      const client = await inRoom(tom, way);

      client.socket.emit(READING, { noteId: "x".repeat(1024 * 1024) });

      expect(await client.ended()).toBeUndefined();
    },
  );

  it("end a connection that sends without a pause", async () => {
    const client = await inRoom(tom);

    for (let count = 0; count < 1100; count++) client.socket.emit("NOISE", {});

    expect(await client.ended()).toEqual({ reason: "TOO_MANY_MESSAGES" });
  });

  it("cut off a client that reads nothing, and the others don't notice", async () => {
    const [slow, other] = [await inRoom(tom), await inRoom(mia)];
    const wire = (
      slow.socket.io.engine.transport as unknown as {
        ws: { _socket?: { pause: () => void }; pause?: () => void };
      }
    ).ws;
    wire.pause?.();
    const live = test.app.get(LiveSender);
    const text = "x".repeat(500_000);

    for (let count = 0; count < 40; count++)
      // oxlint-disable-next-line no-await-in-loop -- as many messages do
      await live.toPeople(mia.organizationId, [tom.id, mia.id], {
        type: "BIG",
        body: { text },
      });

    expect(await other.hears("BIG", 40)).toHaveLength(40);
    await vi.waitFor(async () => {
      const body = (await mia.get(`/v1/presences?userId=${tom.id}`))
        .body as object;
      expect(body).toMatchObject({ items: [{ online: false }] });
    }, SOON);
    slow.leave();
    other.leave();
  });
});

describe("what a later feature builds on", () => {
  it("a new connection is in the conversations of its person from READY on", async () => {
    const conversationId = randomUUID();
    test.app
      .get(LiveConversations)
      .findWith(({ userId }) =>
        Promise.resolve(userId === mia.id ? [conversationId] : []),
      );
    const [hers, his] = [await inRoom(mia), await inRoom(tom)];
    const live = test.app.get(LiveSender);

    await live.toConversation(mia.organizationId, conversationId, {
      type: "ONLY_HERE",
      body: {},
    });
    await live.toOrganization(mia.organizationId, { type: "END", body: {} });

    await Promise.all([hers.hears("END"), his.hears("END")]);
    expect(hers.of("ONLY_HERE")).toHaveLength(1);
    expect(his.of("ONLY_HERE")).toEqual([]);
    hers.leave();
    his.leave();
  });

  it("a feature hears that a connection is gone", async () => {
    const gone = vi.fn(() => Promise.resolve());
    test.app.get(LiveConnections).whenEnded(gone);
    const client = await inRoom(tom);
    const { id } = client.socket;

    client.leave();

    const { id: userId, organizationId } = tom;
    await vi.waitFor(() => {
      expect(gone).toHaveBeenCalledWith({ id, userId, organizationId });
    }, SOON);
  });
});

describe("sending", () => {
  it("isn't possible inside a transaction", async () => {
    const live = test.app.get(LiveSender);
    const { organizationId } = mia;

    const sent = test.app
      .get(UnitOfWork)
      .runFor(organizationId, async () =>
        live.toOrganization(organizationId, { type: "EARLY", body: {} }),
      );

    await expect(sent).rejects.toThrow("after the transaction");
  });

  it("to nobody reaches nobody", async () => {
    const client = await inRoom(mia);
    const live = test.app.get(LiveSender);

    await live.toPeople(mia.organizationId, [], { type: "NOBODY", body: {} });
    await live.toPeople(mia.organizationId, [mia.id], {
      type: "LAST",
      body: {},
    });

    await client.hears("LAST");
    expect(client.of("NOBODY")).toEqual([]);
    client.leave();
  });

  it("puts no text in a log", async () => {
    const noteId = await noteOf(mia);
    const [hers, his] = [await inRoom(mia), await inRoom(tom)];
    const live = test.app.get(LiveSender);

    const lines = await logged(async () => {
      await hers.send(READING, { noteId, secret: "my-private-text" });
      await hers.send("my-private-type", {});
      await his.send("ADMIN_ONLY", { text: "my-private-text" });
      await live.toOrganization(mia.organizationId, {
        type: "TEXT",
        body: { text: "my-private-text" },
      });
      await his.hears("TEXT");
    });

    // Something was logged at all.
    expect(lines).toContain("access_denied");
    expect(lines).not.toContain("my-private");
    hers.leave();
    his.leave();
  });
});
