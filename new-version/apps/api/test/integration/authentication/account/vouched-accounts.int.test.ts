import type { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AUTH_POOL } from "@/shared/authentication/auth.js";
import { startApp, type TestApp } from "../../../support/app.js";
import {
  CUSTOMERS,
  newCustomer,
} from "../../../support/operations/customers.js";
import type { Person } from "../../../support/people.js";
import { Browser, newAddress, resetLink } from "../../../support/sign-up.js";

const TEMPORARY = "a-temporary-password";
const OWN = "a-password-of-their-own";

let test: TestApp;
let pool: Pool;
let admin: Person;
beforeAll(async () => {
  test = await startApp();
  pool = test.app.get<Pool>(AUTH_POOL);
  admin = await test.people.superAdmin();
});
afterAll(async () => test.app.close());

/** A super admin makes a customer, and the account of its owner with it. */
const add = async (by: Person, email: string) =>
  by
    .post(
      CUSTOMERS,
      newCustomer({
        ownerEmail: email,
        access: "PASSWORD",
        temporaryPassword: TEMPORARY,
      }),
    )
    .expect(201);
const isVouched = async (email: string) => {
  const { rowCount } = await pool.query(
    `select 1 from authentication.vouched_accounts v join users u on u.id = v.user_id where u.email = $1`,
    [email],
  );
  return rowCount === 1;
};
/** Chooses a new password with the link from the mailbox, as only its owner can. */
const reset = async (email: string) => {
  const browser = new Browser(test);
  await browser.send().post("/api/auth/request-password-reset", {
    email,
    redirectTo: "http://web.test/set-password",
  });
  const page = await browser.open(await resetLink(test, email));
  expect((await browser.choosePassword(page, OWN)).status).toBe(200);
  return browser;
};

describe("an account whose address only a super admin knows", () => {
  it("keeps the mark when the person only changes the password", async () => {
    const email = newAddress();
    await add(admin, email);
    const browser = new Browser(test);
    await browser.signIn(email, TEMPORARY);

    const changed = await browser.send().post("/api/auth/change-password", {
      currentPassword: TEMPORARY,
      newPassword: OWN,
    });

    expect(changed.status).toBe(200);
    expect(await isVouched(email)).toBe(true);
  });

  it("becomes an ordinary one when the mailbox proves it, and whoever used it before is out", async () => {
    const email = newAddress();
    await add(admin, email);
    // The super admin knows the first password, so this may be them.
    const before = new Browser(test);
    await before.signIn(email, TEMPORARY);

    const browser = await reset(email);

    expect(await isVouched(email)).toBe(false);
    await before.send().get("/v1/me").expect(401);
    expect((await browser.signIn(email, OWN)).status).toBe(200);
    // They don't have to choose a third password.
    await browser.send().get("/v1/me").expect(200);
  });
});
