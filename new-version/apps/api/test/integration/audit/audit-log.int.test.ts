import { randomUUIDv7 } from "node:crypto";
import { Body, Controller, Module, Post } from "@nestjs/common";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { type AuditEntry, AuditLog } from "@/shared/audit/audit-log.js";
import { Public } from "@/shared/authentication/marks.js";
import { Needs } from "@/shared/authorization/authorization.guard.js";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { startApp, type TestApp } from "../../support/app.js";
import { ExampleAreaModule } from "../../support/example-area/index.js";
import type { Member } from "../../support/people.js";

/** Writes an entry from a request that nobody is logged in for, as a path of the login library or the console would. */
@Controller("v1")
class RecordingController {
  constructor(
    private readonly audit: AuditLog,
    private readonly uow: UnitOfWork,
  ) {}

  @Public()
  @Post(["record", "operations/record", "Operations/record-loudly"])
  async record(@Body() { id }: { id: string }): Promise<void> {
    await this.uow.run(async () =>
      this.audit.record({ ...entry(id), actor: { type: "USER", id: "them" } }),
    );
  }

  @Needs("conversation:read")
  @Post("record-logged-in")
  async recordLoggedIn(@Body() { id }: { id: string }): Promise<void> {
    const actor = { type: "SYSTEM", id: "somebody-else" } as const;
    await this.uow.run(async () => this.audit.record({ ...entry(id), actor }));
  }

  @Public()
  @Post("record-as-nobody")
  async recordAsNobody(@Body() { id }: { id: string }): Promise<void> {
    await this.uow.run(async () => this.audit.record(entry(id)));
  }
}

@Module({ controllers: [RecordingController] })
class RecordingModule {}

const entry = (id: string): AuditEntry => ({
  action: "thing.happened",
  target: { type: "thing", id },
});

let test: TestApp;
let uow: UnitOfWork;
let audit: AuditLog;
let mia: Member;
let tom: Member;
beforeAll(async () => {
  test = await startApp({ imports: [ExampleAreaModule, RecordingModule] });
  uow = test.app.get(UnitOfWork);
  audit = test.app.get(AuditLog);
  mia = await test.people.member("owner");
  tom = await test.people.member("owner");
});
afterAll(async () => test.app.close());

/** The entries about one thing, as the operations console sees them. */
async function entriesAbout(id: string): Promise<Record<string, unknown>[]> {
  return uow.run(async () => {
    await uow.query(
      "select set_config('app.reads_whole_audit_log', 'on', true)",
    );
    return uow.query<Record<string, unknown>>(
      "select organization_id, actor_type, actor_id, action, about_type, before, after, ip, in_console from audit_log where about_id = $1 order by id",
      [id],
    );
  });
}

async function shareNote(member: Member): Promise<string> {
  const written = await member.post("/v1/notes", { title: "Mine" }).expect(201);
  const { id } = written.body as { id: string };
  await member.post(`/v1/notes/${id}/share`).expect(200);
  return id;
}

describe("an entry of a request", () => {
  it("says who did it, from where and for which organization", async () => {
    const id = await shareNote(mia);

    expect(await entriesAbout(id)).toEqual([
      {
        organization_id: mia.organizationId,
        actor_type: "USER",
        actor_id: mia.id,
        action: "note.shared",
        about_type: "note",
        before: null,
        after: null,
        ip: expect.any(String) as string,
        in_console: false,
      },
    ]);
  });

  it("isn't written for a change that is refused", async () => {
    const id = await shareNote(mia);

    await mia.post(`/v1/notes/${id}/share`).expect(409);

    expect(await entriesAbout(id)).toHaveLength(1);
  });

  it("is written once when two ask at the same moment", async () => {
    const written = await mia.post("/v1/notes", { title: "Twice" }).expect(201);
    const { id } = written.body as { id: string };
    const share = async () => mia.post(`/v1/notes/${id}/share`);

    const answers = await Promise.all([share(), share()]);

    expect(
      answers.map(({ status }) => status).toSorted((a, b) => a - b),
    ).toEqual([200, 409]);
    expect(await entriesAbout(id)).toHaveLength(1);
  });

  it("names who is logged in, whatever the use case says", async () => {
    const id = randomUUIDv7();

    await mia.post("/v1/record-logged-in", { id }).expect(201);

    expect(await entriesAbout(id)).toMatchObject([
      { actor_type: "USER", actor_id: mia.id },
    ]);
  });

  it("has the address that our proxy saw, not one that the client invented", async () => {
    const id = randomUUIDv7();
    const headers = { "X-Forwarded-For": "198.51.100.1, 203.0.113.9" };

    await test.stranger(headers).post("/v1/record", { id }).expect(201);

    expect(await entriesAbout(id)).toMatchObject([{ ip: "203.0.113.9" }]);
  });

  it.each([
    ["/v1/record", false],
    ["/v1/operations/record", true],
    ["/v1/Operations/record-loudly", true],
  ])("of %s knows whether it is the console: %s", async (path, inConsole) => {
    const id = randomUUIDv7();

    await test.stranger().post(path, { id }).expect(201);

    expect(await entriesAbout(id)).toMatchObject([
      { actor_id: "them", organization_id: null, in_console: inConsole },
    ]);
  });

  it("is refused when nobody says who did it", async () => {
    const id = randomUUIDv7();

    await test.stranger().post("/v1/record-as-nobody", { id }).expect(500);

    expect(await entriesAbout(id)).toEqual([]);
  });
});

describe("an entry of a job or a script", () => {
  const job = { type: "SYSTEM", id: "clean-up" } as const;

  it("says who it is, and has no address", async () => {
    const id = randomUUIDv7();

    await uow.runFor(mia.organizationId, async () =>
      audit.record({
        ...entry(id),
        actor: job,
        before: { days: 30 },
        metadata: { days: 7, fields: ["days"] },
      }),
    );

    expect(await entriesAbout(id)).toMatchObject([
      {
        actor_type: "SYSTEM",
        actor_id: "clean-up",
        before: { days: 30 },
        after: { days: 7, fields: ["days"] },
        ip: null,
        in_console: false,
      },
    ]);
  });

  it("is refused without an actor, and without a transaction", async () => {
    const unnamed = uow.run(async () => audit.record(entry(randomUUIDv7())));
    await expect(unnamed).rejects.toThrow(/actor/);

    const loose = audit.record({ ...entry(randomUUIDv7()), actor: job });
    await expect(loose).rejects.toThrow(/No transaction/);
  });

  it("goes when the change is undone", async () => {
    const id = randomUUIDv7();

    const failing = uow.run(async () => {
      await audit.record({ ...entry(id), actor: job });
      throw new Error("the change failed");
    });

    await expect(failing).rejects.toThrow("the change failed");
    expect(await entriesAbout(id)).toEqual([]);
  });

  it("undoes the change when it can't be written", async () => {
    const title = `Undone ${randomUUIDv7()}`;
    const inMias = async (sql: string) =>
      uow.runFor(mia.organizationId, async () => uow.query(sql, [title]));

    const failing = uow.runFor(mia.organizationId, async () => {
      await uow.query(
        "insert into example.notes (id, organization_id, title, status) values ($1, $2, $3, 'PRIVATE')",
        [randomUUIDv7(), mia.organizationId, title],
      );
      await audit.record({ action: "Not a name.at all", actor: job });
    });

    await expect(failing).rejects.toThrow(/audit_log_action_check/);
    expect(
      await inMias("select id from example.notes where title = $1"),
    ).toEqual([]);
  });
});

describe("the table", () => {
  const reading = "select about_id from audit_log where about_id in ($1, $2)";

  it("shows an organization its own entries, and none of the platform", async () => {
    const ofMia = await shareNote(mia);
    const ofPlatform = randomUUIDv7();
    await test.stranger().post("/v1/record", { id: ofPlatform }).expect(201);
    const seenBy = async ({ organizationId }: Member) =>
      uow.runFor(organizationId, async () =>
        uow.query(reading, [ofMia, ofPlatform]),
      );

    expect(await seenBy(mia)).toEqual([{ about_id: ofMia }]);
    expect(await seenBy(tom)).toEqual([]);
  });

  it("gives an error to whoever chose no organization", async () => {
    const id = await shareNote(mia);

    const forgotten = uow.run(async () => uow.query(reading, [id, id]));

    await expect(forgotten).rejects.toThrow();
  });

  it("takes no entry for another organization", async () => {
    const foreign = uow.runFor(mia.organizationId, async () =>
      uow.query(
        "insert into audit_log (id, organization_id, actor_type, action) values ($1, $2, 'SYSTEM', 'thing.happened')",
        [randomUUIDv7(), tom.organizationId],
      ),
    );

    await expect(foreign).rejects.toThrow(/row-level security/);
  });

  it.each([
    "delete from audit_log",
    "update audit_log set action = 'thing.hidden'",
    "truncate audit_log",
  ])("can't be changed by the app: %s", async (sql) => {
    const changing = uow.runFor(mia.organizationId, async () => uow.query(sql));

    await expect(changing).rejects.toThrow(/permission denied/);
  });
});
