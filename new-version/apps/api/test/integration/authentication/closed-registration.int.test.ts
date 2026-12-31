import { randomUUID } from "node:crypto";
import type { Pool } from "pg";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { AUTH_POOL } from "@/shared/authentication/auth.js";
import { startApp, type TestApp } from "../../support/app.js";
import type { Person } from "../../support/people.js";
import {
  auditOf,
  Browser,
  fastest,
  newAddress,
  userRow,
} from "../../support/sign-up.js";

const PASSWORD = "a-long-enough-password";

let test: TestApp;
let pool: Pool;
let admin: Person;
beforeAll(async () => {
  test = await startApp();
  pool = test.app.get<Pool>(AUTH_POOL);
  admin = await test.people.superAdmin();
});
afterEach(async () => {
  await pool.query("update platform_settings set registration_enabled = true");
});
afterAll(async () => test.app.close());

const close = async () =>
  pool.query("update platform_settings set registration_enabled = false");
const invite = async (email: string) => {
  const answer = await admin
    .post("/v1/operations/account-invitations", { email })
    .expect(201);
  const { id, link } = answer.body as { id: string; link: string };
  return { id, token: new URL(link).searchParams.get("invite") ?? "" };
};
const signUp = async (email: string, token?: string) =>
  new Browser(test).signUp(
    email,
    PASSWORD,
    token === undefined ? {} : { token },
  );
const offer = async (inviteToken: string) => {
  const query = new URLSearchParams({ inviteToken });
  const answer = await test
    .stranger()
    .get(`/v1/registration?${query.toString()}`)
    .expect(200);
  return answer.body as { invitedEmail?: string };
};

describe("an invitation while signing up is switched off", () => {
  it("lets its address in once, and is used up", async () => {
    const email = newAddress();
    const { id, token } = await invite(email);
    await close();

    expect((await offer(token)).invitedEmail).toBe(email);
    expect((await signUp(newAddress(), token)).status).toBe(403);
    expect((await signUp(email, token)).status).toBe(200);

    expect(await offer(token)).not.toHaveProperty("invitedEmail");
    const user = await userRow(pool, email);
    const entries = await auditOf(pool, id);
    expect(entries.at(-1)).toMatchObject({
      action: "account-invitation.accepted",
      actor_id: user?.id,
    });
  });

  it("doesn't count when it was revoked", async () => {
    const email = newAddress();
    const { id, token } = await invite(email);
    await admin.post(`/v1/operations/account-invitations/${id}/revoke`);
    await close();

    expect((await signUp(email, token)).status).toBe(403);
  });
});

describe("signing up while it is switched off", () => {
  const answerFor = async (email: string) => {
    const answer = await signUp(email);
    return {
      status: answer.status,
      body: answer.body as unknown,
      cookies: answer.get("Set-Cookie") ?? [],
      headers: Object.keys(answer.headers)
        .filter((name) => !name.startsWith("x-ratelimit"))
        .sort((a, b) => a.localeCompare(b)),
    };
  };

  it("answers alike, and after the same time, whether an address has an account or an invitation", async () => {
    const invited = newAddress();
    await invite(invited);
    const { email: taken } = await test.people.person();
    await close();
    const answers: Awaited<ReturnType<typeof answerFor>>[] = [];

    const times = await fastest(
      3,
      [newAddress, () => taken, () => invited].map(
        (email) => async () => answers.push(await answerFor(email())),
      ),
    );

    expect(answers[0]).toMatchObject({
      status: 403,
      body: { code: "REGISTRATION_DISABLED" },
      cookies: [],
    });
    for (const answer of answers) expect(answer).toEqual(answers[0]);
    expect(Math.min(...times)).toBeGreaterThanOrEqual(590);
    expect(Math.max(...times) - Math.min(...times)).toBeLessThan(150);
  });

  it("names no address for a token that nobody gave out", async () => {
    await close();

    for (const token of ["x".repeat(40), randomUUID()])
      expect(await offer(token)).toEqual({ registrationEnabled: false });
  });
});
