import { setTimeout as sleep } from "node:timers/promises";
import type { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { AUTH_POOL } from "@/shared/authentication/auth.js";
import { startApp, type TestApp } from "../../support/app.js";
import { WEB } from "../../support/requests.js";
import {
  Browser,
  links,
  newAddress,
  userRow,
  fastest,
} from "../../support/sign-up.js";

vi.hoisted(() => {
  // Under test the library checks no origins. Here it does, as in production.
  vi.stubEnv("NODE_ENV", "development");
  vi.stubEnv("TEST", "");
});

const STRANGERS = "password-of-the-stranger";
const OWNERS = "password-of-the-owner";

let test: TestApp;
let pool: Pool;
beforeAll(async () => {
  test = await startApp();
  pool = test.app.get<Pool>(AUTH_POOL);
});
afterAll(async () => test.app.close());

const browser = (origin?: string) => new Browser(test, origin);
const statusOfSignIn = async (email: string, password: string) =>
  (await browser().signIn(email, password)).status;

describe("confirming an address", () => {
  it("takes one click in the browser that signed up", async () => {
    const [email, mine] = [newAddress(), browser()];
    await mine.signUp(email, OWNERS);
    const [link = ""] = await links(test, email, 1);

    const landing = await mine.open(link);

    expect(landing.href).toBe(`${WEB}/onboarding?step=1`);
    expect(await userRow(pool, email)).toMatchObject({ verified: true });
    await mine.send().get("/v1/me").expect(200);
  });

  it("gives an account that a stranger made to nobody, until the owner chose a password", async () => {
    const [email, stranger, owner] = [newAddress(), browser(), browser()];
    await stranger.signUp(email, STRANGERS);
    const [link = ""] = await links(test, email, 1);

    // The owner clicks the link in the email that they didn't ask for.
    const page = await owner.open(link);

    expect(page.origin + page.pathname).toBe(`${WEB}/reset-password`);
    expect(page.searchParams.get("confirm")).toBe("1");
    expect(page.searchParams.get("redirect")).toBe("/onboarding?step=1");
    expect(await userRow(pool, email)).toMatchObject({ verified: false });
    expect(await statusOfSignIn(email, STRANGERS)).toBe(403);
    await owner.send().get("/v1/me").expect(401);

    // The link still works, for example after a mail scanner opened it.
    await owner
      .choosePassword(await owner.open(link), OWNERS)
      .then((answer) => {
        expect(answer.status).toBe(200);
      });
    expect(await userRow(pool, email)).toMatchObject({ verified: true });
    expect(await statusOfSignIn(email, STRANGERS)).toBe(401);
    expect(await statusOfSignIn(email, OWNERS)).toBe(200);
  });
});

describe("signing up again with an address that waits for confirmation", () => {
  it("lets only the newest password work, and the older link does nothing", async () => {
    const [email, stranger, owner] = [newAddress(), browser(), browser()];
    const first = await stranger.signUp(email, STRANGERS);
    const [older = ""] = await links(test, email, 1);
    // A link knows its time only to the second.
    await sleep(1100);
    const second = await owner.signUp(email, OWNERS);
    const [, newer = ""] = await links(test, email, 2);

    expect((await owner.open(older)).searchParams.get("error")).toBe(
      "INVALID_TOKEN",
    );
    expect(await userRow(pool, email)).toMatchObject({ verified: false });
    expect((await owner.open(newer)).pathname).toBe("/onboarding");
    expect(await userRow(pool, email)).toMatchObject({ verified: true });
    expect(await statusOfSignIn(email, OWNERS)).toBe(200);
    expect(await statusOfSignIn(email, STRANGERS)).toBe(401);
    expect(shape(second)).toEqual(shape(first));
  });

  it("doesn't let the stranger, who signs up last, confirm through the owner's click", async () => {
    const [email, owner, stranger] = [newAddress(), browser(), browser()];
    await owner.signUp(email, OWNERS);
    await stranger.signUp(email, STRANGERS);
    const [, newest = ""] = await links(test, email, 2);

    const page = await owner.open(newest);

    expect(page.pathname).toBe("/reset-password");
    expect(await userRow(pool, email)).toMatchObject({ verified: false });
  });

  it("can't replace the password while the account is being confirmed", async () => {
    const [email, owner] = [newAddress(), browser()];
    await owner.signUp(email, OWNERS);
    const [link = ""] = await links(test, email, 1);

    await Promise.all([
      owner.open(link),
      browser().signUp(email, STRANGERS),
      browser().signUp(email, STRANGERS),
    ]);

    // Either the click came first and confirmed the owner's password, or it came last and confirmed nothing.
    const { verified } = (await userRow(pool, email)) ?? {};
    expect(await statusOfSignIn(email, STRANGERS)).not.toBe(200);
    expect(await statusOfSignIn(email, OWNERS)).toBe(verified ? 200 : 401);
  });

  it("changes nothing of an account in use, sends no email and answers the same", async () => {
    const [email, owner] = [newAddress(), browser()];
    const first = await owner.signUp(email, OWNERS);
    const [link = ""] = await links(test, email, 1);
    await owner.open(link);

    const again = await browser().signUp(email, STRANGERS);
    const fresh = await browser().signUp(newAddress(), STRANGERS);

    expect(again.status).toBe(200);
    expect(shape(again)).toEqual(shape(first));
    expect(shape(fresh)).toEqual(shape(first));
    expect(await statusOfSignIn(email, OWNERS)).toBe(200);
    expect(await statusOfSignIn(email, STRANGERS)).toBe(401);
    await sleep(500);
    expect(test.emails.sent.filter(({ to }) => to === email)).toHaveLength(1);
  });

  it("takes as long for every address", async () => {
    const [taken, waiting] = [newAddress(), newAddress()];
    await test.people.person().then(async ({ id }) => {
      await pool.query("update users set email = $2 where id = $1", [
        id,
        taken,
      ]);
    });
    await browser().signUp(waiting, STRANGERS);

    const times = await fastest(
      3,
      [newAddress, () => taken, () => waiting].map(
        (email) => async () => browser().signUp(email(), STRANGERS),
      ),
    );

    expect(Math.min(...times)).toBeGreaterThanOrEqual(590);
    expect(Math.max(...times) - Math.min(...times)).toBeLessThan(150);
  });

  it("can't be done by another website in the owner's browser", async () => {
    const email = newAddress();
    const headers = {
      Origin: "https://evil.test",
      "Sec-Fetch-Site": "cross-site",
      "Sec-Fetch-Mode": "navigate",
      "Content-Type": "application/x-www-form-urlencoded",
    };

    const answer = await test
      .stranger(headers)
      .post("/api/auth/sign-up/email")
      .send(`email=${email}&password=${STRANGERS}&name=x`);

    expect(answer.status).toBe(403);
    expect(answer.get("Set-Cookie")).toBeUndefined();
    expect(await userRow(pool, email)).toBeUndefined();
  });
});

describe("a password reset", () => {
  const askFor = async (email: string) =>
    browser()
      .send()
      .post("/api/auth/request-password-reset", {
        email,
        redirectTo: `${WEB}/reset-password`,
      });

  it("confirms the address and removes what a stranger added", async () => {
    const [email, owner] = [newAddress(), browser()];
    await browser().signUp(email, STRANGERS);
    await links(test, email, 1);
    await askFor(email);
    const [, link = ""] = await links(test, email, 2);

    const answer = await owner.choosePassword(await owner.open(link), OWNERS);

    expect(answer.status).toBe(200);
    expect(await userRow(pool, email)).toMatchObject({ verified: true });
    expect(await statusOfSignIn(email, STRANGERS)).toBe(401);
    expect(await statusOfSignIn(email, OWNERS)).toBe(200);
  });

  it("ends every session of a confirmed account", async () => {
    const [email, thief] = [newAddress(), browser()];
    await thief.signUp(email, STRANGERS);
    const [link = ""] = await links(test, email, 1);
    await thief.open(link);
    await thief.send().get("/v1/me").expect(200);
    await askFor(email);
    const [, reset = ""] = await links(test, email, 2);

    const owner = browser();
    await owner.choosePassword(await owner.open(reset), OWNERS);

    await thief.send().get("/v1/me").expect(401);
  });

  it("answers alike and after the same time for every address", async () => {
    const { email } = await test.people.person();

    const answers = [];
    for (const address of [email, newAddress()]) {
      const start = Date.now();
      const answer = await askFor(address);
      expect(Date.now() - start).toBeGreaterThanOrEqual(590);
      answers.push([answer.status, answer.body]);
    }

    expect(answers[0]).toEqual(answers[1]);
  });
});

/** What a stranger sees of an answer: the names and kinds of its fields, and of its headers that could tell something. */
function shape(answer: {
  status: number;
  body: { user: object; token: unknown };
  get: (name: "Set-Cookie") => string[] | undefined;
}) {
  return {
    status: answer.status,
    token: answer.body.token,
    // In their order: that could tell something too.
    user: Object.entries(answer.body.user).map(([name, value]) =>
      ["role", "banned", "twoFactorEnabled", "mustChangePassword"].includes(
        name,
      )
        ? `${name}:${String(value)}`
        : `${name}:${value === null ? "null" : typeof value}`,
    ),
    cookies: (answer.get("Set-Cookie") ?? []).map((line) =>
      line.replace(/=[0-9a-f]{64};/, "=<proof>;").replace(/Expires=[^;]+/, ""),
    ),
  };
}
