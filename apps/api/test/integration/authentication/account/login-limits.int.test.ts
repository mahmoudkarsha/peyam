import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { startApp, type TestApp } from "../../../support/app.js";
import { logged } from "../../../support/logged.js";
import { PASSWORD } from "../../../support/people.js";
import { WEB } from "../../../support/requests.js";
import { Browser, newAddress } from "../../../support/sign-up.js";

let test: TestApp;
beforeAll(async () => {
  test = await startApp();
});
afterAll(async () => test.app.close());

it("nobody is locked out by somebody else who tries their address", async () => {
  const { email } = await test.people.person();
  const attacker = test.stranger({ Origin: "http://web.test" });
  const statuses: number[] = [];
  for (let count = 0; count < 12; count += 1) {
    const answer = await attacker.post("/api/auth/sign-in/email", {
      email,
      password: `a-wrong-password-${String(count)}`,
    });
    statuses.push(answer.status);
  }

  expect(statuses[0]).toBe(401);
  expect(statuses.at(-1)).toBe(429);
  expect((await new Browser(test).signIn(email, PASSWORD)).status).toBe(200);
});

describe("an account whose password is guessed from many addresses", () => {
  /** A try from an address of its own. */
  const guess = async (email: string, from = test.stranger({ Origin: WEB })) =>
    from.post("/api/auth/sign-in/email", {
      email,
      password: "a-wrong-password-42",
    });
  const guessed = async (email: string, times: number) => {
    const answers = [];
    for (let time = 0; time < times; time += 1)
      // oxlint-disable-next-line no-await-in-loop -- one after the other
      answers.push((await guess(email)).status);
    return answers;
  };

  it("is in the log once, without its address, and lets every address try less", async () => {
    const { email } = await test.people.person();
    const log = await logged(async () => {
      expect(new Set(await guessed(email, 31))).toEqual(new Set([401]));
    });
    expect(log.split("security.account_guessed")).toHaveLength(2);
    expect(log).not.toContain(email);

    const attacker = test.stranger({ Origin: WEB });
    const statuses: number[] = [];
    for (let time = 0; time < 4; time += 1)
      // oxlint-disable-next-line no-await-in-loop
      statuses.push((await guess(email, attacker)).status);

    expect(statuses).toEqual([401, 401, 401, 429]);
    const refused = await guess(email, attacker);
    expect(refused.body).toMatchObject({ code: "RATE_LIMITED" });
    expect(Number(refused.get("Retry-After"))).toBeGreaterThan(60);
  });

  it("still lets its owner in, from a new address and after mistakes from one that it knows", async () => {
    const { email } = await test.people.person();
    const home = test.stranger({ Origin: WEB });
    const signIn = async (password: string, from = home) =>
      (await from.post("/api/auth/sign-in/email", { email, password })).status;
    expect(await signIn(PASSWORD)).toBe(200);
    await guessed(email, 30);

    expect(await signIn(PASSWORD, test.stranger({ Origin: WEB }))).toBe(200);
    for (let time = 0; time < 3; time += 1)
      // oxlint-disable-next-line no-await-in-loop
      expect(await signIn("a-wrong-password-42")).toBe(401);
    expect(await signIn(PASSWORD)).toBe(200);
  });

  it("is treated like one that isn't there", async () => {
    const nobody = newAddress();
    await guessed(nobody, 30);
    const attacker = test.stranger({ Origin: WEB });
    for (let time = 0; time < 3; time += 1)
      // oxlint-disable-next-line no-await-in-loop
      expect((await guess(nobody, attacker)).status).toBe(401);
    expect((await guess(nobody, attacker)).status).toBe(429);
  });
});
