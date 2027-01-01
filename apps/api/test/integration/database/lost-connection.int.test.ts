import { Client } from "pg";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { startApp, type TestApp } from "../../support/app.js";
import { OPERATOR_DATABASE } from "../../support/databases.js";
import type { Member } from "../../support/people.js";

const operator = new Client({ connectionString: OPERATOR_DATABASE });
let test: TestApp;
let owner: Member;
beforeAll(async () => {
  await operator.connect();
  test = await startApp({ receives: false });
  owner = await test.people.member("owner");
});
afterAll(async () => {
  await operator.end();
  await test.app.close();
});

/** As when Postgres starts again. Returns how many connections of the app that ended. */
async function endAllConnections(): Promise<number> {
  const { rowCount } = await operator.query(
    `select pg_terminate_backend(pid) from pg_stat_activity
     where datname = current_database() and usename = 'peyam_app'`,
  );
  return rowCount ?? 0;
}

it("goes on after the database ended every connection", async () => {
  const died = vi.fn();
  process.on("uncaughtException", died);
  try {
    // One of the login library, one of our rules around it, and one of the app.
    await owner.get("/v1/audit-log-entries").expect(200);
    expect(await endAllConnections()).toBeGreaterThanOrEqual(3);

    await vi.waitFor(
      async () => {
        await owner.get("/v1/audit-log-entries").expect(200);
      },
      { timeout: 10_000, interval: 100 },
    );

    expect(died).not.toHaveBeenCalled();
  } finally {
    process.off("uncaughtException", died);
  }
});
