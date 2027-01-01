import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { get, type IncomingMessage } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, beforeEach, expect, it, vi } from "vitest";
import { ChatExport } from "@/contexts/chat/index.js";
import {
  type ChatApp,
  direct,
  group,
  startChat,
  write,
  writeAll,
} from "../../support/chat/chat.js";
import { logged } from "../../support/logged.js";
import { ask, entriesBy } from "../../support/operations/console.js";
import { outcomeOf } from "../../support/organizations/members.js";
import type { Member } from "../../support/people.js";
import { WEB } from "../../support/requests.js";

const EXPORT = "/v1/organization-export";

let test: ChatApp;
let port: number;
let mia: Member;
let tom: Member;
beforeAll(async () => {
  test = await startChat();
  await test.app.listen(0, "127.0.0.1");
  ({ port } = test.app.getHttpServer().address() as AddressInfo);
});
afterAll(async () => test.app.close());
beforeEach(async () => {
  vi.restoreAllMocks();
  mia = await test.people.member("owner");
  tom = await test.people.member("member", mia);
});

interface Line {
  readonly kind: string;
  readonly member?: { userId: string; email: string };
  readonly message?: { id: string; text?: string };
}
/** Opens the file without reading it. */
async function open({ session }: Member): Promise<IncomingMessage> {
  const Cookie = `better-auth.session_token=${session}`;
  const asked = get({
    host: "127.0.0.1",
    port,
    path: EXPORT,
    headers: { Cookie, Origin: WEB },
  });
  const [answer] = (await once(asked, "response")) as [IncomingMessage];
  return answer;
}
async function linesOf(who: Member): Promise<Line[]> {
  const parts: Buffer[] = [];
  for await (const part of await open(who)) parts.push(part as Buffer);
  const text = Buffer.concat(parts).toString("utf8");
  expect(text.endsWith("\n")).toBe(true);
  return text
    .trimEnd()
    .split("\n")
    .map((line) => JSON.parse(line) as Line);
}

it("has everything in its order, a last line, and nothing of another organization", async () => {
  const stranger = await test.people.member("owner");
  const friend = await test.people.member("member", stranger);
  await write(stranger, (await direct(stranger, friend)).id, "not for you");
  const { id } = await group(mia, [tom]);
  await writeAll(mia, id, ["سڵاو\nline", "two"]);

  const answer = await open(mia);
  answer.destroy();
  const lines = await linesOf(mia);

  expect(answer.headers).toMatchObject({
    "content-type": "application/x-ndjson",
    "content-disposition": expect.stringMatching(
      /^attachment; filename="organization-export-\d{4}-\d\d-\d\d\.ndjson"$/,
    ) as string,
  });
  expect(lines.map(({ kind }) => kind)).toEqual([
    "ORGANIZATION",
    "MEMBER",
    "MEMBER",
    "CONVERSATION",
    "MESSAGE",
    "MESSAGE",
    "END",
  ]);
  expect(lines[0]).toMatchObject({
    organization: { id: mia.organizationId, name: "Acme" },
  });
  expect(lines[1]?.member).toMatchObject({ email: mia.email });
  expect(lines[4]?.message?.text).toBe("سڵاو\nline");
  const all = JSON.stringify(lines);
  expect(all).not.toContain("not for you");
  expect(all).not.toContain(stranger.organizationId);
});

it("is only for owners", async () => {
  const admin = await test.people.member("admin", mia);

  expect(outcomeOf(await admin.get(EXPORT))).toBe("403 FORBIDDEN");
  expect(outcomeOf(await tom.get(EXPORT))).toBe("403 FORBIDDEN");
});

it("is in the audit log, and is refused after five in an hour", async () => {
  for (let time = 0; time < 5; time += 1)
    // oxlint-disable-next-line no-await-in-loop -- one after the other
    expect((await linesOf(mia)).at(-1)).toEqual({ kind: "END" });

  const sixth = await mia.get(EXPORT);

  expect(outcomeOf(sixth)).toBe("429 RATE_LIMITED");
  expect(Number(sixth.get("Retry-After"))).toBeGreaterThan(60);
  const entries = await entriesBy(mia.id);
  expect(
    entries.filter(({ action }) => action === "organization.exported"),
  ).toHaveLength(5);
});

it("reads on only when somebody takes what was there, and stops when they leave", async () => {
  let asked = 0;
  vi.spyOn(test.app.get(ChatExport), "messages").mockImplementation(
    async (_, limit) => {
      asked += 1;
      const text = "x".repeat(4000);
      const messages = Array.from({ length: limit }, () => ({
        id: randomUUID(),
        text,
      }));
      return Promise.resolve(messages as never);
    },
  );

  const answer = await open(mia);
  await once(answer, "readable");
  await new Promise((resolve) => setTimeout(resolve, 1000));
  const whileNobodyReads = asked;
  await new Promise((resolve) => setTimeout(resolve, 1000));

  // It never ends: 200 messages of 4 kB for each question, and a network holds only some MB.
  expect(asked).toBe(whileNobodyReads);
  answer.destroy();
  await new Promise((resolve) => setTimeout(resolve, 500));
  const afterwards = asked;
  await new Promise((resolve) => setTimeout(resolve, 500));
  expect(asked).toBe(afterwards);
});

it.each([
  ["the role is taken", "update members set role = 'admin' where user_id = $1"],
  ["the login ends", "delete from sessions where user_id = $1"],
])("stops before the next part when %s", async (_, change) => {
  // Or the database keeps the last one.
  await test.people.member("owner", mia);
  let parts = 0;
  vi.spyOn(test.app.get(ChatExport), "messages").mockImplementation(
    async (_organization, limit) => {
      parts += 1;
      if (parts === 2) await ask(change, [mia.id]);
      const messages = Array.from({ length: parts > 4 ? 0 : limit }, () => ({
        id: randomUUID(),
        text: "secret",
      }));
      return Promise.resolve(messages as never);
    },
  );

  const log = await logged(async () => {
    const answer = await open(mia);
    answer.resume();
    await new Promise((resolve) => {
      answer.once("close", resolve);
      answer.once("error", resolve);
    });
    // The server writes its line after the reader has noticed.
    await new Promise((resolve) => setTimeout(resolve, 300));
  });

  expect(parts).toBe(2);
  expect(log).toContain("an export was stopped");
});

it("has no last line when something fails on the way, and says so in the log", async () => {
  vi.spyOn(test.app.get(ChatExport), "conversations").mockRejectedValue(
    new Error("the database is away"),
  );
  let text = "";

  const log = await logged(async () => {
    const answer = await open(mia);
    answer.on("data", (part: Buffer) => {
      text += part.toString("utf8");
    });
    await new Promise((resolve) => {
      answer.once("close", resolve);
      answer.once("error", resolve);
    });
    // The server writes its line after the reader has noticed.
    await new Promise((resolve) => setTimeout(resolve, 300));
  });

  expect(text).not.toContain("END");
  expect(log).toContain("an export broke off");
  expect(log).not.toContain(mia.email);
});
