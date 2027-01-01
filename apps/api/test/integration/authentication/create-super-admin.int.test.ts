import type { Pool } from "pg";
import { afterAll, afterEach, beforeAll, expect, it, vi } from "vitest";
import { AUTH_POOL } from "@/shared/authentication/auth.js";
import { startApp, type TestApp } from "../../support/app.js";
import { CUSTOMERS } from "../../support/operations/customers.js";
import { WEB } from "../../support/requests.js";
import { addSecondFactor, logInWithBoth } from "../../support/second-factor.js";
import { Browser } from "../../support/sign-up.js";
import { LOGIN_PASSWORD } from "../../support/test-password.js";

let test: TestApp;
let pool: Pool;
beforeAll(async () => {
  test = await startApp();
  pool = test.app.get<Pool>(AUTH_POOL);
  await pool.query("update users set role = 'user' where role = 'super-admin'");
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
  await import("@/scripts/create-super-admin.js");
  return printed.join("");
}

it("makes the first super admin also while nobody may register, and without a mail server", async () => {
  await pool.query("update platform_settings set registration_enabled = false");
  // It prints a link, so a new installation needs no mail server for its first super admin.
  vi.stubEnv("MAIL_CATCHER", "");

  const printed = await run("--email", "first@example.test");

  await pool.query("update platform_settings set registration_enabled = true");
  expect(printed).toContain("Open this within an hour:");
  const token = /token=(\S+)/.exec(printed)?.[1];
  await test
    .stranger({ Origin: WEB })
    .post("/api/auth/reset-password", {
      token,
      newPassword: "a-long-enough-password",
    })
    .expect(200);
  // The platform's entries are only for who says that they read the whole log.
  const client = await pool.connect();
  await client.query("set app.reads_whole_audit_log = 'on'");
  const { rows } = await client.query(
    "select u.role, l.action, l.actor_type, l.organization_id from users u join audit_log l on l.about_id = u.id::text where u.email = 'first@example.test'",
  );
  await client.query("reset app.reads_whole_audit_log");
  client.release();
  expect(rows).toEqual([
    {
      role: "super-admin",
      action: "super-admin.created",
      actor_type: "SYSTEM",
      organization_id: null,
    },
  ]);
});

it("whom it made sets up a second step, and then reaches the console", async () => {
  const email = "first@example.test";
  const browser = new Browser(test);
  await browser.signIn(email, LOGIN_PASSWORD);
  await browser.send().get(CUSTOMERS).expect(403);

  const code = await addSecondFactor(browser.send());

  const both = await logInWithBoth(test, { email }, code);
  await both.get(CUSTOMERS).expect(200);
});

it("makes another one only when that is wanted", async () => {
  const refused = await run("--email", "second@example.test");
  expect(refused).toContain("--additional");
  expect(process.exitCode).toBe(1);

  const printed = await run("--email", "second@example.test", "--additional");
  expect(printed).toContain("http://operations.test/set-password?token=");
});
