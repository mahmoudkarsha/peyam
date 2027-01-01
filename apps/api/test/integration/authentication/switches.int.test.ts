import type { Pool } from "pg";
import { afterAll, afterEach, beforeAll, expect, it } from "vitest";
import { AUTH_POOL } from "@/shared/authentication/auth.js";
import { startApp, type TestApp } from "../../support/app.js";
import { ExampleAreaModule } from "../../support/example-area/index.js";
import { type Member, PASSWORD } from "../../support/people.js";
import { WEB } from "../../support/requests.js";

let test: TestApp;
let pool: Pool;
let owner: Member;
beforeAll(async () => {
  test = await startApp({ imports: [ExampleAreaModule] });
  pool = test.app.get<Pool>(AUTH_POOL);
  owner = await test.people.member("owner");
});
afterEach(async () => {
  for (const table of ["platform_settings", "customers"])
    // oxlint-disable-next-line no-await-in-loop -- a handful of rows
    await pool.query(
      `update ${table} set login_enabled = true, registration_enabled = true`,
    );
});
afterAll(async () => test.app.close());

const LOGIN_DISABLED = { status: 403, code: "LOGIN_DISABLED" };

it.each(["platform_settings", "customers"])(
  "stops people at once when the login is off in %s",
  async (table) => {
    await pool.query(`update ${table} set login_enabled = false`);

    const answer = await owner.get("/v1/notes");

    expect(answer.body).toMatchObject(LOGIN_DISABLED);
  },
);

it("lets a super admin in while the login is off", async () => {
  await pool.query("update platform_settings set login_enabled = false");

  const admin = await test.people.superAdmin();

  const answer = await admin.get("/v1/notes");
  expect(answer.body).toMatchObject({ code: "NO_ORGANIZATION" });
});

it("refuses a login while it is off", async () => {
  const { email } = await test.people.person();
  await pool.query("update platform_settings set login_enabled = false");

  const answer = await test
    .stranger({ Origin: WEB })
    .post("/api/auth/sign-in/email", { email, password: PASSWORD });

  expect(answer.status).toBe(403);
  expect(answer.body).toMatchObject({ code: "LOGIN_DISABLED" });
});

it("refuses a registration while it is off, and our own code still makes accounts", async () => {
  await pool.query("update platform_settings set registration_enabled = false");

  const answer = await test
    .stranger({ Origin: WEB })
    .post("/api/auth/sign-up/email", {
      email: "late@example.test",
      password: PASSWORD,
      name: "Late",
    });

  expect(answer.status).toBe(403);
  expect(answer.body).toMatchObject({ code: "REGISTRATION_DISABLED" });
  await expect(test.people.person()).resolves.toBeDefined();
});

it("lets somebody with a temporary password do nothing before they chose one", async () => {
  await pool.query(
    "update users set must_change_password = true where id = $1",
    [owner.id],
  );

  const before = await owner.get("/v1/notes");
  const changed = await owner
    .post("/api/auth/change-password", {
      currentPassword: PASSWORD,
      newPassword: "another-long-password",
    })
    .expect(200);

  expect(before.body).toMatchObject({ code: "PASSWORD_CHANGE_REQUIRED" });
  // Whoever knew the temporary password is out, and the browser goes on with a new session.
  await owner.get("/v1/notes").expect(401);
  const Cookie = (changed.get("Set-Cookie") ?? [])
    .map((line) => line.split(";", 1)[0])
    .join("; ");
  await test.stranger({ Origin: WEB, Cookie }).get("/v1/notes").expect(200);
});
