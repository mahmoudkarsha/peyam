import { randomUUID } from "node:crypto";
import type { Pool } from "pg";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { AUTH_POOL } from "@/shared/authentication/auth.js";
import {
  type NewAccount,
  type SignUpAttempt,
  SignUps,
} from "@/shared/authentication/sign-ups.js";
import { startApp, type TestApp } from "../../support/app.js";
import { PASSWORD } from "../../support/people.js";
import { WEB } from "../../support/requests.js";

const TOKEN = { "x-invite-token": "the-token" };
const REFUSED = { status: 403, code: "REGISTRATION_DISABLED" };

let test: TestApp;
let pool: Pool;
const attempts: SignUpAttempt[] = [];
const accounts: NewAccount[] = [];
beforeAll(async () => {
  test = await startApp();
  pool = test.app.get<Pool>(AUTH_POOL);
  const signUps = test.app.get(SignUps);
  signUps.letInWith((attempt) => {
    attempts.push(attempt);
    return Promise.resolve(attempt.inviteToken === "the-token");
  });
  signUps.whenCreated((account) => {
    accounts.push(account);
    return Promise.resolve();
  });
});
afterEach(async () => {
  attempts.length = 0;
  accounts.length = 0;
  await pool.query("update platform_settings set registration_enabled = true");
});
afterAll(async () => test.app.close());

const close = async () =>
  pool.query("update platform_settings set registration_enabled = false");
const newAddress = () => `${randomUUID()}@example.test`;
const signUp = async (headers: object, body: object = {}) => {
  const email = newAddress();
  const answer = await test
    .stranger({ Origin: WEB, ...headers })
    .post("/api/auth/sign-up/email", {
      email,
      password: PASSWORD,
      name: "Mia",
      ...body,
    });
  return { answer, email };
};
const accountOf = async (email: string) => {
  const { rows } = await pool.query<{ id: string }>(
    "select id from users where email = $1",
    [email],
  );
  return rows[0];
};

describe("the door of the sign-up", () => {
  it("tells who came through it", async () => {
    const { answer, email } = await signUp({});

    expect(answer.status).toBe(200);
    const id = (await accountOf(email))?.id;
    expect(accounts).toEqual([{ id, email }]);
  });

  it("gives nobody a role that the request asks for", async () => {
    const { answer, email } = await signUp({}, { role: "super-admin" });

    expect(answer.status).toBe(400);
    expect(await accountOf(email)).toBeUndefined();
  });

  it("takes no other field that is ours", async () => {
    const field = { mustChangePassword: true, twoFactorEnabled: true };

    const { email } = await signUp({}, field);

    const { rows } = await pool.query(
      "select must_change_password, two_factor_enabled from users where email = $1",
      [email],
    );
    expect(rows).toEqual([
      { must_change_password: false, two_factor_enabled: false },
    ]);
  });

  it("isn't asked by our own code", async () => {
    await close();

    const { email } = await test.people.person();

    expect(await accountOf(email)).toBeDefined();
  });
});

describe("the length of a password (SEC-AUTH-02)", () => {
  it.each([
    [11, 400],
    [12, 200],
    [128, 200],
    [129, 400],
  ])("of %i characters is answered with %i", async (length, status) => {
    const { answer } = await signUp({}, { password: "k".repeat(length) });

    expect(answer.status).toBe(status);
  });
});

describe("a closed door", () => {
  it("opens for who was invited", async () => {
    await close();

    const { answer, email } = await signUp(TOKEN);

    expect(answer.status).toBe(200);
    expect(attempts[0]).toEqual({
      email,
      inviteToken: "the-token",
    });
    expect(await accountOf(email)).toBeDefined();
  });

  it("says the same about an address with an account", async () => {
    const { email: taken } = await test.people.person();
    await close();

    const known = await signUp({}, { email: taken });
    const unknown = await signUp({ "x-invite-token": "wrong" });

    expect(known.answer.body).toEqual(unknown.answer.body);
    expect(known.answer.body).toMatchObject(REFUSED);
    expect(await accountOf(unknown.email)).toBeUndefined();
  });

  it("still explains a password that is too short", async () => {
    await close();

    const { answer } = await signUp({}, { password: "short" });

    expect(answer.status).toBe(400);
    expect(answer.body).toMatchObject({ code: "PASSWORD_TOO_SHORT" });
  });
});
