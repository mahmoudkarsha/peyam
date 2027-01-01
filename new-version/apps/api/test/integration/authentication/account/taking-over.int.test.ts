import type { Pool } from "pg";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { AUTH_POOL } from "@/shared/authentication/auth.js";
import { LoginLibrary } from "@/shared/authentication/login-library.js";
import { LoginPaths } from "@/shared/authentication/login-paths.js";
import { startApp, type TestApp } from "../../../support/app.js";
import {
  CUSTOMERS,
  newCustomer,
} from "../../../support/operations/customers.js";
import { type Member, PASSWORD, type Person } from "../../../support/people.js";
import { addSecondFactor } from "../../../support/second-factor.js";
import { Browser, newAddress, resetLink } from "../../../support/sign-up.js";

/** What an attacker tries who made an account for somebody else's address, or who got into somebody's session. */
const TEMPORARY = "a-temporary-password";
const OWN = "a-password-of-their-own";

let test: TestApp;
let pool: Pool;
let admin: Person;
let mallory: Member;
let email: string;
beforeAll(async () => {
  test = await startApp();
  pool = test.app.get<Pool>(AUTH_POOL);
  admin = await test.people.superAdmin();
});
beforeEach(async () => {
  mallory = await test.people.member("owner");
  email = newAddress();
});
afterAll(async () => test.app.close());

/** Somebody who knows the first password uses the account of an address before its owner, and stays logged in. */
async function squat(): Promise<Browser> {
  await admin
    .post(
      CUSTOMERS,
      newCustomer({
        ownerEmail: email,
        access: "PASSWORD",
        temporaryPassword: TEMPORARY,
      }),
    )
    .expect(201);
  const browser = new Browser(test);
  await browser.signIn(email, TEMPORARY);
  const changed = await browser.send().post("/api/auth/change-password", {
    currentPassword: TEMPORARY,
    newPassword: "a-password-of-mallory",
  });
  expect(changed.status).toBe(200);
  browser.keep(changed);
  return browser;
}

/** The page of the link that the mailbox gets, `count` says which one, from 1. */
async function pageOf(address: string, count = 1): Promise<URL> {
  const browser = new Browser(test);
  await browser.send().post("/api/auth/request-password-reset", {
    email: address,
    redirectTo: "http://web.test/set-password",
  });
  return browser.open(await resetLink(test, address, count));
}

describe("a password that was reset by email", () => {
  it("leaves nothing of before when the app stops right after the change", async () => {
    const before = await squat();
    vi.spyOn(test.app.get(LoginPaths), "runAfter").mockRejectedValueOnce(
      new Error("stopped"),
    );

    await new Browser(test).choosePassword(await pageOf(email), OWN);

    await before.send().get("/v1/me").expect(401);
    const { rowCount } = await pool.query(
      "select 1 from authentication.vouched_accounts v join users u on u.id = v.user_id where u.email = $1",
      [email],
    );
    expect(rowCount).toBe(0);
  });

  it("lets nobody in with the old one when the app stops before the change", async () => {
    await squat();
    const page = await pageOf(email);
    const { internalAdapter } = await test.app.get(LoginLibrary).auth.$context;
    vi.spyOn(internalAdapter, "updatePassword").mockRejectedValueOnce(
      new Error("stopped"),
    );

    const failed = await new Browser(test).choosePassword(page, OWN);

    expect(failed.status).toBe(500);
    const old = await new Browser(test).signIn(email, "a-password-of-mallory");
    expect(old.status).toBe(401);
    const again = await new Browser(test).choosePassword(
      await pageOf(email, 2),
      OWN,
    );
    expect(again.status).toBe(200);
  });

  it("reads the token where the library reads it", async () => {
    const before = await squat();
    const token = (await pageOf(email)).searchParams.get("token") ?? "";

    const answer = await new Browser(test)
      .send()
      .post(`/api/auth/reset-password?token=${token}`, {
        token: "",
        newPassword: OWN,
      });

    expect(answer.status).toBe(200);
    await before.send().get("/v1/me").expect(401);
    expect((await new Browser(test).signIn(email, OWN)).status).toBe(200);
  });

  it("changes nothing yet when the new one is too short", async () => {
    const page = await pageOf(mallory.email);

    const answer = await new Browser(test).choosePassword(page, "short");

    expect(answer.status).toBe(400);
    await mallory.get("/v1/me").expect(200);
    const right = await new Browser(test).choosePassword(page, OWN);
    expect(right.status).toBe(200);
  });

  // Whoever changes the mail server could read these links (ADR 0008).
  it("isn't enough for an owner who has a second step", async () => {
    await addSecondFactor(mallory);
    const reader = new Browser(test);
    await reader.choosePassword(await pageOf(mallory.email), OWN);

    const answer = await reader.signIn(mallory.email, OWN);

    expect(answer.body).toMatchObject({ twoFactorRedirect: true });
    await reader.send().get("/v1/me").expect(401);
    const off = await reader
      .send()
      .post("/api/auth/two-factor/disable", { password: OWN });
    expect(off.status).toBe(401);
  });
});

describe("the password of somebody whose session was stolen", () => {
  const wrong = { password: "a-wrong-password" };
  const GUESSES = {
    "change-password": {
      currentPassword: wrong.password,
      newPassword: OWN,
    },
    "two-factor/enable": wrong,
    "two-factor/disable": wrong,
    "two-factor/get-totp-uri": wrong,
    "two-factor/generate-backup-codes": wrong,
  };

  it.each(Object.entries(GUESSES))(
    "can be guessed five times, however many computers try: %s",
    async (path, body) => {
      let computer = 0;
      // Each from another one, which the limits of the library for an address don't see.
      const guess = async () => {
        computer += 1;
        const { status } = await mallory
          .post(`/api/auth/${path}`, body)
          .set("X-Forwarded-For", `198.51.100.${String(computer)}`);
        return status;
      };

      for (let count = 0; count < 5; count += 1)
        // oxlint-disable-next-line no-await-in-loop -- one after the other, as they are counted
        expect(await guess()).toBe(400);

      expect(await guess()).toBe(429);
    },
  );

  it("is counted together, for the person and not for the computer", async () => {
    const statuses: number[] = [];
    for (const [path, body] of Object.entries(GUESSES))
      // oxlint-disable-next-line no-await-in-loop -- one after the other, as they are counted
      statuses.push((await mallory.post(`/api/auth/${path}`, body)).status);
    const answer = await mallory.post("/api/auth/two-factor/enable", wrong);

    expect(statuses).toEqual([400, 400, 400, 400, 400]);
    expect(answer.status).toBe(429);
    const other = await test.people.person();
    const free = await other.post("/api/auth/two-factor/enable", wrong);
    expect(free.status).toBe(400);
  });

  it("starts at zero again after the right one", async () => {
    const guess = async () =>
      mallory.post("/api/auth/two-factor/enable", wrong);
    for (let count = 0; count < 4; count += 1)
      // oxlint-disable-next-line no-await-in-loop -- one after the other, as they are counted
      await guess();

    await mallory
      .post("/api/auth/two-factor/enable", {
        password: PASSWORD,
      })
      .expect(200);

    expect((await guess()).status).toBe(400);
    expect((await guess()).status).toBe(400);
  });

  it("isn't checked by an address that does nothing else", async () => {
    await mallory.post("/api/auth/verify-password", wrong).expect(404);
  });
});
