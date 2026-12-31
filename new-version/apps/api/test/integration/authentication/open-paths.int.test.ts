import type { Pool } from "pg";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { AUTH_POOL } from "@/shared/authentication/auth.js";
import { OrganizationStandings } from "@/shared/authentication/organization-standings.js";
import { startApp, type TestApp } from "../../support/app.js";
import type { Member } from "../../support/people.js";

const LIBRARY = "/api/auth";

let test: TestApp;
let pool: Pool;
let owner: Member;
const suspended = new Set<string>();
beforeAll(async () => {
  test = await startApp();
  pool = test.app.get<Pool>(AUTH_POOL);
  owner = await test.people.member("owner");
  test.app.get(OrganizationStandings).findWith((id) =>
    Promise.resolve({
      isSuspended: suspended.has(id),
    }),
  );
});
afterEach(async () => {
  suspended.clear();
  for (const table of ["platform_settings", "customers"])
    // oxlint-disable-next-line no-await-in-loop -- two rows
    await pool.query(
      `update ${table} set login_enabled = true, registration_enabled = true`,
    );
});
afterAll(async () => test.app.close());

const closeCustomerOf = async ({ organizationId }: Member) =>
  pool.query(
    `update customers set login_enabled = false
     where id = (select customer_id from organizations where id = $1)`,
    [organizationId],
  );
const switchTo = async (member: Member, organizationId: string | null) =>
  member.post(`${LIBRARY}/organization/set-active`, { organizationId });
/** What an owner could do to their organization, and read of it. */
const everythingOf = async (member: Member) => [
  await member.delete(`/v1/organizations/${member.organizationId}`),
  await member.get("/v1/audit-log-entries"),
];
/** What the login library answers for the person. */
const ofTheLibrary = async (member: Member) => [
  await member.get(`${LIBRARY}/organization/list`),
  await switchTo(member, member.organizationId),
];
const codesOf = (answers: { status: number; body: unknown }[]) =>
  answers.map(({ status, body }) => [
    status,
    (body as { code?: string } | null)?.code,
  ]);

describe("somebody with a session", () => {
  it("can do nothing while the login is off for everybody", async () => {
    await pool.query("update platform_settings set login_enabled = false");

    const codes = codesOf([
      ...(await everythingOf(owner)),
      ...(await ofTheLibrary(owner)),
    ]);

    expect(codes).toEqual(codes.map(() => [403, "LOGIN_DISABLED"]));
  });

  it("can only go somewhere else while it is off for the customer", async () => {
    await closeCustomerOf(owner);

    const codes = codesOf(await everythingOf(owner));

    expect(codes).toEqual(codes.map(() => [403, "LOGIN_DISABLED"]));
    const others = await ofTheLibrary(owner);
    expect(others.map(({ status }) => status)).toEqual([200, 200]);
  });

  it("can still log out then", async () => {
    const person = await test.people.person();
    await pool.query("update platform_settings set login_enabled = false");

    await person.post(`${LIBRARY}/two-factor/enable`, {}).expect(403);

    await person.post(`${LIBRARY}/sign-out`, {}).expect(200);
  });

  it("has to choose a password before anything else", async () => {
    const member = await test.people.member("owner");
    await pool.query(
      "update users set must_change_password = true where id = $1",
      [member.id],
    );

    const codes = codesOf([
      ...(await everythingOf(member)),
      ...(await ofTheLibrary(member)),
      await member.patch("/v1/me", { name: "Mia" }),
    ]);

    expect(codes).toEqual(codes.map(() => [403, "PASSWORD_CHANGE_REQUIRED"]));
  });
});

describe("a suspended organization", () => {
  it("shows and changes nothing", async () => {
    suspended.add(owner.organizationId);

    const codes = codesOf(await everythingOf(owner));

    expect(codes).toEqual(codes.map(() => [403, "ORGANIZATION_SUSPENDED"]));
  });

  it("can't be named by somebody who works in another one", async () => {
    const other = await test.people.member("owner");
    await test.people.join(other, owner.organizationId, "owner");
    await switchTo(other, other.organizationId).then(({ status }) => {
      expect(status).toBe(200);
    });
    const { organizationId } = owner;

    const answers = [
      await other.get(`/v1/audit-log-entries?organizationId=${organizationId}`),
      await other.delete(`/v1/organizations/${organizationId}`),
    ];

    expect(codesOf(answers)).toEqual([
      [400, "VALIDATION_FAILED"],
      [404, "ORGANIZATION_NOT_FOUND"],
    ]);
  });

  it("can be left for another one", async () => {
    const member = await test.people.member("owner");
    await test.people.member("owner", member);
    suspended.add(member.organizationId);

    await member.get(`${LIBRARY}/organization/list`).expect(200);
    expect((await switchTo(member, null)).status).toBe(200);
    expect((await switchTo(member, member.organizationId)).status).toBe(200);
  });
});

it("refuses an ID that is none", async () => {
  const answer = await switchTo(owner, "1' or '1'='1");

  expect(answer.status).toBe(400);
  expect(answer.body).toMatchObject({
    code: "VALIDATION_FAILED",
    errors: [{ field: "organizationId", code: "WRONG_FORMAT" }],
  });
});

it("leaves strangers to the library", async () => {
  const answer = await test
    .stranger({ Origin: "http://web.test" })
    .get(`${LIBRARY}/organization/list`);

  expect(answer.status).toBe(401);
});
