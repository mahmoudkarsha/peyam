import type { TestApp } from "../../support/app.js";
import { ask, OPERATIONS } from "../../support/operations/console.js";
import { PASSWORD } from "../../support/people.js";
import type { Requests } from "../../support/requests.js";
import { addSecondFactor } from "../../support/second-factor.js";
import { operationsOfContract } from "../contract/contract.js";

/** What the contract has for the operations console. */
export const CONSOLE_OPERATIONS = operationsOfContract().filter(({ address }) =>
  address.startsWith("/v1/operations/"),
);

/** Everybody whom the operations console refuses. */
export const REFUSED = [
  "nobody",
  "a normal user",
  "an owner of an organization",
  "a super admin who only gave the password",
  "a super admin without a second step",
  "somebody who was a super admin when they logged in",
] as const;

/** Who is refused, and the status that they get. */
export type Refused = (typeof REFUSED)[number];

/** A super admin with a second factor, who logged in with the password only. */
async function halfLoggedIn(test: TestApp): Promise<Requests> {
  const admin = await test.people.person("super-admin");
  await addSecondFactor(admin);
  const answer = await test
    .stranger({ Origin: OPERATIONS })
    .post("/api/auth/sign-in/email", {
      email: admin.email,
      password: PASSWORD,
    })
    .expect(200);
  const cookies = answer.get("Set-Cookie") ?? [];
  return test.stranger({
    Origin: OPERATIONS,
    Cookie: cookies.map((cookie) => cookie.split(";")[0]).join("; "),
  });
}

/** Somebody who was a super admin when they logged in. */
async function formerAdmin(test: TestApp): Promise<Requests> {
  const admin = await test.people.superAdmin();
  await ask("update users set role = 'user' where id = $1", [admin.id]);
  return admin;
}

/** One of each. */
export async function refusedCallers(
  test: TestApp,
): Promise<Record<Refused, readonly [Requests, number]>> {
  return {
    nobody: [test.stranger({ Origin: OPERATIONS }), 401],
    "a normal user": [await test.people.person(), 403],
    "an owner of an organization": [await test.people.member("owner"), 403],
    "a super admin who only gave the password": [await halfLoggedIn(test), 401],
    "a super admin without a second step": [
      await test.people.person("super-admin"),
      403,
    ],
    "somebody who was a super admin when they logged in": [
      await formerAdmin(test),
      403,
    ],
  };
}
