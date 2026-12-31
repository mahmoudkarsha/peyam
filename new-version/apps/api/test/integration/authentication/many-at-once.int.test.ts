import { afterAll, beforeAll, expect, it } from "vitest";
import { startApp, type TestApp } from "../../support/app.js";
import { PASSWORD } from "../../support/people.js";
import { WEB } from "../../support/requests.js";
import { newAddress } from "../../support/sign-up.js";

/** More than the login has connections. */
const PEOPLE = 20;

let test: TestApp;
beforeAll(async () => {
  test = await startApp();
});
afterAll(async () => test.app.close());

it("lets many people sign up at the same moment", async () => {
  // The library holds a connection while it makes an account, and our rules ask the database in the middle of that.
  // With the same few connections for both, everybody would wait for everybody.
  const answers = await Promise.all(
    Array.from({ length: PEOPLE }, async (_none, index) =>
      test
        .stranger({
          Origin: WEB,
          "X-Forwarded-For": `203.0.113.${String(index + 1)}`,
        })
        .post("/api/auth/sign-up/email", {
          email: newAddress(),
          password: PASSWORD,
          name: "Somebody",
        }),
    ),
  );

  expect(answers.map(({ status }) => status)).toEqual(
    Array.from({ length: PEOPLE }, () => 200),
  );
}, 60_000);
