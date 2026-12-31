import { afterAll, beforeAll, expect, it } from "vitest";
import { startApp, type TestApp } from "../../../support/app.js";
import { PASSWORD } from "../../../support/people.js";
import { Browser } from "../../../support/sign-up.js";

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
