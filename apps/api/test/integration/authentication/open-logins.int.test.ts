import { randomUUID } from "node:crypto";
import { permissionsOfMember } from "@newstarters/talk-authorization";
import { afterAll, beforeAll, beforeEach, expect, it } from "vitest";
import { type Login, OpenLogins } from "@/contexts/authentication/index.js";
import { startApp, type TestApp } from "../../support/app.js";
import { ask } from "../../support/operations/console.js";
import type { Member, Person } from "../../support/people.js";

let test: TestApp;
let logins: OpenLogins;
let mia: Member;
beforeAll(async () => {
  test = await startApp({ receives: false });
  logins = test.app.get(OpenLogins);
});
afterAll(async () => test.app.close());
beforeEach(async () => {
  mia = await test.people.member("member");
});

/** The newest login of somebody. */
async function loginOf({ id }: Person): Promise<Login> {
  const [row] = await ask<{ id: string }>(
    "select id from sessions where user_id = $1 order by created_at desc limit 1",
    [id],
  );
  return { userId: id, sessionId: row?.id ?? "" };
}

it("names the language of who may be in the organization", async () => {
  await mia.patch("/v1/me", { locale: "ku" }).expect(200);
  const login = await loginOf(mia);
  const stranger = await loginOf(await test.people.member("owner"));

  expect(await logins.reaching(mia.organizationId, [login, stranger])).toEqual([
    { ...login, locale: "ku", permissions: permissionsOfMember("member") },
  ]);
  expect(await logins.reaching(mia.organizationId, [])).toEqual([]);
});

it("takes no session for the one of somebody else", async () => {
  const other = await test.people.member("member", mia);
  const { sessionId } = await loginOf(mia);
  const mixed = { userId: other.id, sessionId };

  expect(await logins.reaching(mia.organizationId, [mixed])).toEqual([]);
  expect(await logins.endedAmong([mixed])).toEqual([mixed]);
});

it.each([
  ["a time that is over", "update sessions set expires_at = now()", "user_id"],
  ["a block", "update users set banned = true", "id"],
  ["no membership", "delete from members", "user_id"],
])("ends with %s", async (_, change, column) => {
  const login = await loginOf(mia);
  expect(await logins.endedAmong([login])).toEqual([]);

  await ask(`${change} where ${column} = $1`, [mia.id]);

  expect(await logins.endedAmong([login])).toEqual([login]);
  expect(await logins.reaching(mia.organizationId, [login])).toEqual([]);
});

it.each([
  ["a password that somebody else chose", "must_change_password = true"],
  ["the rights of a super admin", "role = 'super-admin'"],
])("hears nothing with %s, and isn't over", async (_, change) => {
  const login = await loginOf(mia);

  await ask(`update users set ${change} where id = $1`, [mia.id]);

  expect(await logins.reaching(mia.organizationId, [login])).toEqual([]);
  expect(await logins.endedAmong([login])).toEqual([]);
});

it("hears nothing without the second step that an owner asks for, and isn't over", async () => {
  const login = await loginOf(mia);
  const { organizationId } = mia;
  await ask(
    "update organizations set second_step_required = true where id = $1",
    [organizationId],
  );

  expect(await logins.reaching(organizationId, [login])).toEqual([]);
  expect(await logins.endedAmong([login])).toEqual([]);

  await ask("update users set two_factor_enabled = true where id = $1", [
    mia.id,
  ]);
  await ask(
    "insert into two_factors (id, user_id, secret, backup_codes, verified) values ($1, $2, 'x', 'x', true)",
    [randomUUID(), mia.id],
  );
  // The factor alone isn't enough: this login was made without it.
  expect(await logins.reaching(organizationId, [login])).toEqual([]);

  await ask("update sessions set second_step = true where id = $1", [
    login.sessionId,
  ]);
  expect(await logins.reaching(organizationId, [login])).toHaveLength(1);
});

it("hears nothing while the login of the customer is off, or of a deleted organization", async () => {
  const login = await loginOf(mia);
  const { organizationId } = mia;
  const byCustomer =
    "where id = (select customer_id from organizations where id = $1)";

  await ask(`update customers set login_enabled = false ${byCustomer}`, [
    organizationId,
  ]);
  expect(await logins.reaching(organizationId, [login])).toEqual([]);

  await ask(`update customers set login_enabled = true ${byCustomer}`, [
    organizationId,
  ]);
  expect(await logins.reaching(organizationId, [login])).toHaveLength(1);
  await ask("update organizations set deleted_at = now() where id = $1", [
    organizationId,
  ]);
  expect(await logins.reaching(randomUUID(), [login])).toEqual([]);
  expect(await logins.reaching(organizationId, [login])).toEqual([]);
});
