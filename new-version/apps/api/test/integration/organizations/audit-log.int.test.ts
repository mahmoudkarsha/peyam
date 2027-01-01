import { randomUUIDv7 } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AuditLogQueries } from "@/contexts/organizations/index.js";
import { type AuditEntry, AuditLog } from "@/shared/audit/audit-log.js";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { startApp, type TestApp } from "../../support/app.js";
import type { Member } from "../../support/people.js";

const ENTRIES = "/v1/audit-log-entries";

interface Entry {
  id: string;
  action: string;
  actorId?: string;
  actorEmail?: string;
  targetId?: string;
  metadata: object;
}

let test: TestApp;
let uow: UnitOfWork;
let audit: AuditLog;
let queries: AuditLogQueries;
beforeAll(async () => {
  test = await startApp();
  uow = test.app.get(UnitOfWork);
  audit = test.app.get(AuditLog);
  queries = test.app.get(AuditLogQueries);
});
afterAll(async () => test.app.close());

/** Writes one entry of a member, or of the platform, and gives the ID of its target. */
async function write(
  member: Member | undefined,
  action: AuditEntry["action"],
  more: Partial<AuditEntry> = {},
): Promise<string> {
  const id = randomUUIDv7();
  const entry = {
    action,
    target: { type: "document", id },
    actor: { type: "USER" as const, id: member?.id ?? randomUUIDv7() },
    ...more,
  };
  if (member === undefined) await uow.run(async () => audit.record(entry));
  else await uow.runFor(member.organizationId, async () => audit.record(entry));
  // Entries are listed by their IDs, which are in order only from one millisecond to the next.
  await new Promise((resolve) => setTimeout(resolve, 2));
  return id;
}

async function find(member: Member, query = ""): Promise<Entry[]> {
  const answer = await member.get(`${ENTRIES}${query}`).expect(200);
  return (answer.body as { items: Entry[] }).items;
}

const targets = (entries: readonly Entry[]) =>
  entries.map(({ targetId }) => targetId);

describe("the list of an organization", () => {
  it("never shows an entry of another organization or of the platform", async () => {
    const [mia, eve] = [
      await test.people.member("owner"),
      await test.people.member("owner"),
    ];
    const own = await write(eve, "document.created");
    const foreign = await write(mia, "document.created");
    await write(undefined, "document.created", {
      actor: { type: "USER", id: mia.id },
    });

    const attempts = [
      "",
      "?limit=100",
      `?actorId=${mia.id}`,
      "?action=document.created",
      `?cursor=ffffffff-ffff-7fff-bfff-ffffffffffff`,
      `?organizationId=${mia.organizationId}`,
    ];
    for (const query of attempts.slice(0, -1)) {
      const seen = targets(await find(eve, query));
      expect(seen.filter((id) => id !== own)).toEqual([]);
    }
    await eve.get(`${ENTRIES}${attempts.at(-1) ?? ""}`).expect(400);
    expect(targets(await find(mia))).toEqual([foreign]);
  });

  it("says who, what and about what, and leaves out what isn't there", async () => {
    const mia = await test.people.member("admin");
    const id = await write(mia, "document.created", {
      metadata: { name: "Bakery" },
    });

    const [entry] = await find(mia);

    expect(entry).toEqual({
      id: expect.any(String) as string,
      actorType: "USER",
      actorId: mia.id,
      actorEmail: mia.email,
      action: "document.created",
      targetType: "document",
      targetId: id,
      metadata: { name: "Bakery" },
      createdAt: expect.any(String) as string,
    });
  });

  it("has no email address for a job, or for an account that is gone", async () => {
    const mia = await test.people.member("owner");
    await write(mia, "document.created", {
      actor: { type: "SYSTEM", id: "clean-up" },
    });
    await write(mia, "document.deleted", {
      actor: { type: "USER", id: randomUUIDv7() },
    });

    const entries = await find(mia);

    expect(entries.map(({ actorEmail }) => actorEmail)).toEqual([
      undefined,
      undefined,
    ]);
    expect(entries.map(({ metadata }) => metadata)).toEqual([{}, {}]);
  });
});

describe("what the platform did in the console", () => {
  it("is there as done by the platform, without who and from where, also for whoever knows the ID", async () => {
    const mia = await test.people.member("owner");
    const admin = await test.people.superAdmin();
    const organization = `/v1/operations/organizations/${mia.organizationId}`;
    await admin
      .post(`${organization}/suspend`, { reason: "Not paid" })
      .expect(200);
    await admin.post(`${organization}/unsuspend`).expect(200);

    const answer = await mia.get(ENTRIES).expect(200);

    const { items } = answer.body as { items: Entry[] };
    expect(items).toHaveLength(2);
    for (const entry of items) {
      expect(entry).toMatchObject({ actorType: "PLATFORM" });
      expect(Object.keys(entry)).not.toContain("actorId");
      expect(Object.keys(entry)).not.toContain("ip");
    }
    expect(JSON.stringify(answer.body)).not.toContain(admin.id);
    expect(JSON.stringify(answer.body)).not.toContain(admin.email);
    expect(await find(mia, `?actorId=${admin.id}`)).toEqual([]);
  });
});

describe("finding entries", () => {
  it.each([
    ["member.created", ["member.created"]],
    ["member", ["member.revoked", "member.created"]],
    ["mem", []],
    ["member.create", []],
    ["%", []],
    ["membe_", []],
    ["mem%25", []],
    ["", []],
  ])("by the action %j", async (action, found) => {
    const mia = await test.people.member("owner");
    await write(mia, "member.created");
    await write(mia, "member.revoked");

    const entries = await find(mia, `?action=${encodeURIComponent(action)}`);

    expect(entries.map((entry) => entry.action)).toEqual(found);
  });

  it("gives pages, the newest first", async () => {
    const mia = await test.people.member("owner");
    const made = [];
    for (let i = 0; i < 3; i += 1)
      made.push(await write(mia, "document.created"));

    const first = await mia.get(`${ENTRIES}?limit=2`).expect(200);
    const { items, nextCursor } = first.body as {
      items: Entry[];
      nextCursor: string;
    };
    const rest = await find(mia, `?limit=2&cursor=${nextCursor}`);

    expect(targets([...items, ...rest])).toEqual(made.toReversed());
  });
});

describe("who may read it", () => {
  it.each([
    ["owner", 200],
    ["admin", 200],
    ["member", 403],
  ] as const)("%s: %i", async (role, status) => {
    const member = await test.people.member(role);

    await member.get(ENTRIES).expect(status);
  });

  it("nobody without a login", async () => {
    await test.stranger().get(ENTRIES).expect(401);
  });
});

describe("the list of the platform", () => {
  it("has all organizations, with details only of what was done in the console", async () => {
    const mia = await test.people.member("owner");
    const actorId = randomUUIDv7();
    const actor = { type: "USER" as const, id: actorId };
    const metadata = { name: "Theirs" };
    const theirs = await write(mia, "document.created", { actor, metadata });
    const ours = await write(undefined, "document.created", {
      actor,
      metadata,
    });

    const all = await queries.listOfPlatform({ actorId, limit: 10 });
    const oneOrganization = await queries.listOfPlatform({
      actorId,
      organizationId: mia.organizationId,
      limit: 10,
    });

    expect(all.items.map(({ targetId }) => targetId)).toEqual([ours, theirs]);
    expect(all.items.map((entry) => entry.metadata)).toEqual([{}, {}]);
    expect(oneOrganization.items.map(({ targetId }) => targetId)).toEqual([
      theirs,
    ]);
  });

  it("can't be asked inside the work of an organization", async () => {
    const mia = await test.people.member("owner");

    const inside = uow.runFor(mia.organizationId, async () =>
      queries.listOfPlatform({ limit: 1 }),
    );

    await expect(inside).rejects.toThrow(/no organization/);
  });

  it("leaves a later transaction of an organization with its own entries only", async () => {
    const [mia, eve] = [
      await test.people.member("owner"),
      await test.people.member("owner"),
    ];
    await write(mia, "document.created");

    for (let i = 0; i < 12; i += 1) await queries.listOfPlatform({ limit: 1 });

    for (let i = 0; i < 12; i += 1) expect(await find(eve)).toEqual([]);
  });
});
