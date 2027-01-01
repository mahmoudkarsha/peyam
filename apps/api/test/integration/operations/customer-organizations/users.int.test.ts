import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { startApp, type TestApp } from "../../../support/app.js";
import {
  ask,
  codeOf,
  entriesAbout,
  statuses,
} from "../../../support/operations/console.js";
import { PASSWORD, type Person } from "../../../support/people.js";
import { WEB } from "../../../support/requests.js";
import { addSecondFactor } from "../../../support/second-factor.js";

const USERS = "/v1/operations/users";

let test: TestApp;
let admin: Person;
beforeAll(async () => {
  test = await startApp();
  admin = await test.people.superAdmin();
});
afterAll(async () => test.app.close());

const idsOf = (page: unknown) =>
  (page as { items: { id: string }[] }).items.map(({ id }) => id);
const found = async ({ email }: Person) =>
  (await admin.get(`${USERS}?search=${encodeURIComponent(email)}`).expect(200))
    .body as { items: object[] };
const logIn = async (email: string) =>
  test
    .stranger({ Origin: WEB })
    .post("/api/auth/sign-in/email", { email, password: PASSWORD });

describe("the list of users", () => {
  it("has nobody twice when somebody signs up between two pages", async () => {
    const oldest = await test.people.person();
    const middle = await test.people.person();
    const newest = await test.people.person();

    const first = await admin.get(`${USERS}?limit=2`).expect(200);
    await test.people.person();
    const { nextCursor } = first.body as { nextCursor: string };
    const second = await admin
      .get(`${USERS}?limit=2&cursor=${nextCursor}`)
      .expect(200);

    expect(idsOf(first.body)).toEqual([newest.id, middle.id]);
    expect(idsOf(second.body)[0]).toBe(oldest.id);
  });

  it("never shows a password or a secret of a user", async () => {
    const person = await test.people.person();
    await addSecondFactor(person);

    const [item] = (await found(person)).items;

    expect(item).toMatchObject({ role: "USER", twoFactorEnabled: true });
    expect(Object.keys(item ?? {}).toSorted()).toEqual([
      "banned",
      "createdAt",
      "email",
      "emailVerified",
      "id",
      "name",
      "role",
      "twoFactorEnabled",
    ]);
  });
});

describe("banning", () => {
  it("signs the user out at once and keeps them out until it is lifted", async () => {
    const person = await test.people.person();

    const answer = await admin
      .post(`${USERS}/${person.id}/ban`, { reason: "Abuse" })
      .expect(200);

    expect(answer.body).toMatchObject({ banned: true, banReason: "Abuse" });
    const session = await person.get("/api/auth/get-session");
    expect(session.body).toBeFalsy();
    expect((await logIn(person.email)).status).not.toBe(200);
    await admin.post(`${USERS}/${person.id}/unban`).expect(200);
    expect((await logIn(person.email)).status).toBe(200);
    expect(await entriesAbout(person.id)).toMatchObject([
      {
        action: "user.banned",
        actor_id: admin.id,
        after: { reason: "Abuse" },
      },
      { action: "user.unbanned", actor_id: admin.id },
    ]);
  });

  it("ends by itself", async () => {
    const person = await test.people.person();
    const answer = await admin
      .post(`${USERS}/${person.id}/ban`, { expiresInSeconds: 3600 })
      .expect(200);
    expect(answer.body).toHaveProperty("banExpiresAt");
    await ask(
      "update users set ban_expires_at = now() - interval '1 minute' where id = $1",
      [person.id],
    );

    expect(await found(person)).toMatchObject({ items: [{ banned: false }] });
    expect((await logIn(person.email)).status).toBe(200);
  });

  it("is refused for oneself, and for somebody who isn't there", async () => {
    const own = await admin.post(`${USERS}/${admin.id}/ban`, {});
    const nobody = await admin.post(`${USERS}/${randomUUID()}/ban`, {});

    expect([own.status, codeOf(own)]).toEqual([409, "PLATFORM_USER_SELF_BAN"]);
    expect(codeOf(nobody)).toBe("PLATFORM_USER_NOT_FOUND");
  });

  it("leaves one of two super admins who ban each other at once", async () => {
    const first = await test.people.superAdmin();
    const second = await test.people.superAdmin();

    const answers = await Promise.all([
      first.post(`${USERS}/${second.id}/ban`, {}),
      second.post(`${USERS}/${first.id}/ban`, {}),
    ]);

    expect(statuses(answers)[0]).toBe(200);
    expect(statuses(answers)[1]).toBeGreaterThanOrEqual(401);
    const left = await ask(
      "select id from users where id = any($1) and not coalesce(banned, false)",
      [[first.id, second.id]],
    );
    expect(left).toHaveLength(1);
  });

  it("leaves no way to delete the account of a super admin", async () => {
    const answers = [
      await admin.post("/api/auth/delete-user", { password: PASSWORD }),
      await admin.post("/api/auth/admin/remove-user", { userId: admin.id }),
      await admin.post("/api/auth/admin/ban-user", { userId: admin.id }),
      await admin.post("/api/auth/admin/impersonate-user", {
        userId: admin.id,
      }),
    ];

    for (const { status } of answers)
      expect(status).toBeGreaterThanOrEqual(400);
    await admin.get(USERS).expect(200);
  });
});
