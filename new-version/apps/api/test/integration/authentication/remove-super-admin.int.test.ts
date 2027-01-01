import { EventEmitter2 } from "@nestjs/event-emitter";
import { Client } from "pg";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  expect,
  it,
  vi,
} from "vitest";
import { startApp, type TestApp } from "../../support/app.js";
import { OPERATOR_DATABASE } from "../../support/databases.js";
import { ask, entriesAbout } from "../../support/operations/console.js";
import { CUSTOMERS } from "../../support/operations/customers.js";
import { PASSWORD, type Person } from "../../support/people.js";
import { Browser } from "../../support/sign-up.js";

let test: TestApp;
beforeAll(async () => {
  test = await startApp();
});
beforeEach(async () => {
  await ask("update users set role = 'user' where role = 'super-admin'");
});
afterEach(() => {
  vi.restoreAllMocks();
  process.exitCode = 0;
});
afterAll(async () => test.app.close());

/** Runs the command as the server does, and returns what it prints. */
async function run(...options: string[]): Promise<string> {
  const printed: string[] = [];
  const print = (text: unknown) => {
    printed.push(String(text));
    return true;
  };
  vi.spyOn(process.stdout, "write").mockImplementation(print);
  vi.spyOn(process.stderr, "write").mockImplementation(print);
  vi.spyOn(process, "argv", "get").mockReturnValue(["node", "x", ...options]);
  vi.resetModules();
  await import("@/scripts/remove-super-admin.js");
  return printed.join("");
}

const stateOf = async ({ id }: Person) => {
  const [row] = await ask(
    `select role, banned, ban_expires_at, (select count(*)::int from sessions where user_id = u.id) as sessions
     from users u where id = $1`,
    [id],
  );
  return row;
};
const REMOVED = {
  role: "user",
  banned: true,
  ban_expires_at: null,
  sessions: 0,
};
const LAST = "the last super admin who can log in";

it("takes the role away, ends every login at once and keeps them out", async () => {
  const stays = await test.people.superAdmin();
  const goes = await test.people.superAdmin();
  await goes.get(CUSTOMERS).expect(200);
  const blocked: unknown[] = [];
  test.app
    .get(EventEmitter2)
    .on("AccountBlocked", ({ userId }: { userId: string }) => {
      blocked.push(userId);
    });

  const printed = await run("--email", goes.email.toUpperCase());

  expect(printed).toContain("is no super admin any more");
  expect(process.exitCode).not.toBe(1);
  await goes.get(CUSTOMERS).expect(401);
  await goes.get("/v1/me").expect(401);
  expect(await stateOf(goes)).toEqual(REMOVED);
  const again = await new Browser(test).signIn(goes.email, PASSWORD);
  expect(again.status).toBe(403);
  // What ends open connections, calls and notifications.
  await expect.poll(() => blocked).toEqual([goes.id]);
  await stays.get(CUSTOMERS).expect(200);
});

it("is in the log of the operations console", async () => {
  const stays = await test.people.superAdmin();
  const goes = await test.people.superAdmin();

  await run("--email", goes.email);

  expect(await entriesAbout(goes.id)).toMatchObject([
    {
      action: "super-admin.removed",
      actor_id: "remove-super-admin",
      organization_id: null,
    },
  ]);
  const { body } = (await stays
    .get("/v1/operations/audit-log-entries?action=super-admin.removed&limit=1")
    .expect(200)) as { body: unknown };
  expect(body).toMatchObject({
    items: [{ actorType: "SYSTEM", targetType: "user", targetId: goes.id }],
  });
});

it("refuses the last one who can log in: a banned one and one without a password don't count", async () => {
  const last = await test.people.superAdmin();
  const banned = await test.people.superAdmin();
  const unused = await test.people.superAdmin();
  await ask("update users set banned = true where id = $1", [banned.id]);
  await ask("delete from accounts where user_id = $1", [unused.id]);

  expect(await run("--email", last.email)).toContain(LAST);

  expect(process.exitCode).toBe(1);
  await last.get(CUSTOMERS).expect(200);
  expect(await entriesAbout(last.id)).toEqual([]);
  // These two can go: the last one stays.
  await run("--email", banned.email);
  await run("--email", unused.email);
  expect(await stateOf(banned)).toEqual(REMOVED);
  expect(await stateOf(unused)).toEqual(REMOVED);
});

it("waits for another command, and then sees who is left", async () => {
  const first = await test.people.superAdmin();
  const second = await test.people.superAdmin();
  const other = new Client({ connectionString: OPERATOR_DATABASE });
  await other.connect();
  try {
    await other.query("begin");
    await other.query(
      "update users set role = 'user', banned = true where id = $1",
      [first.id],
    );
    const running = run("--email", second.email);
    await expect
      .poll(async () =>
        ask(
          "select 1 from pg_stat_activity where wait_event_type = 'Lock' and query like '%super-admin%for no key update%' and datname = current_database()",
        ),
      )
      .toHaveLength(1);
    await other.query("commit");

    expect(await running).toContain(LAST);
  } finally {
    await other.end();
  }
  expect(await stateOf(second)).toMatchObject({ role: "super-admin" });
});

it("refuses an address that isn't one of a super admin", async () => {
  await test.people.superAdmin();
  const person = await test.people.person();

  for (const email of [person.email, "nobody@example.test"])
    // oxlint-disable-next-line no-await-in-loop -- each of them sets the arguments of the process
    expect(await run("--email", email)).toContain("there is no super admin");
  expect(await run()).toContain("--email is required");

  expect(process.exitCode).toBe(1);
  await person.get("/v1/me").expect(200);
});
