import type { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { SessionService } from "@/contexts/authentication/features/profile/application/session.service.js";
import { AUTH_POOL } from "@/shared/authentication/auth.js";
import { startApp, type TestApp } from "../../../support/app.js";
import { outcomeOf } from "../../../support/organizations/members.js";
import { PASSWORD, type Person } from "../../../support/people.js";
import type { Requests } from "../../../support/requests.js";
import { Browser } from "../../../support/sign-up.js";

const PATH = "/v1/me/sessions";

let test: TestApp;
let pool: Pool;
beforeAll(async () => {
  test = await startApp();
  pool = test.app.get<Pool>(AUTH_POOL);
});
afterAll(async () => test.app.close());

const loginOf = async ({ email }: Person) => {
  const browser = new Browser(test);
  await browser.signIn(email, PASSWORD);
  return browser;
};
const sessionsOf = async (somebody: Requests) =>
  (
    (await somebody.get(PATH).expect(200)).body as {
      items: { id: string; current: boolean }[];
    }
  ).items;

describe("the sessions of somebody", () => {
  it("are listed with the current one first, and without the secret", async () => {
    const person = await test.people.person();
    const browser = await loginOf(person);

    const items = await sessionsOf(browser.send());

    expect(items.map(({ current }) => current)).toEqual([true, false]);
    const { rows } = await pool.query<{ token: string }>(
      "select token from sessions where user_id = $1",
      [person.id],
    );
    for (const { token } of rows)
      expect(JSON.stringify(items)).not.toContain(token);
  });

  it("end one by one", async () => {
    const person = await test.people.person();
    const browser = await loginOf(person);
    const own = (await sessionsOf(browser.send())).find(
      ({ current }) => current,
    );

    await person.delete(`${PATH}/${own?.id ?? ""}`).expect(204);

    await browser.send().get("/v1/me").expect(401);
    await person.get("/v1/me").expect(200);
    expect(outcomeOf(await person.delete(`${PATH}/${own?.id ?? ""}`))).toBe(
      "404 SESSION_NOT_FOUND",
    );
  });

  it("end all but the current one", async () => {
    const person = await test.people.person();
    const [one, two] = [await loginOf(person), await loginOf(person)];

    await person.post(`${PATH}/revoke-others`, {}).expect(204);

    await one.send().get("/v1/me").expect(401);
    await two.send().get("/v1/me").expect(401);
    expect(await sessionsOf(person)).toHaveLength(1);
  });

  it("aren't anybody else's", async () => {
    const [person, other] = [
      await test.people.person(),
      await test.people.person(),
    ];
    const [session] = await sessionsOf(other);

    expect(outcomeOf(await person.delete(`${PATH}/${session?.id ?? ""}`))).toBe(
      "404 SESSION_NOT_FOUND",
    );
    await other.get("/v1/me").expect(200);
  });
});

describe("the name", () => {
  it("changes, without the spaces around it", async () => {
    const person = await test.people.person();

    const answer = await person.patch("/v1/me", { name: "  Tom New " });

    expect(answer.body).toMatchObject({ user: { name: "Tom New" } });
    expect((await person.get("/v1/me")).body).toEqual(answer.body);
  });

  it.each([[""], ["  "], ["a".repeat(101)], [null]])(
    "can't be %j",
    async (name) => {
      const person = await test.people.person();

      expect(outcomeOf(await person.patch("/v1/me", { name }))).toBe(
        "400 VALIDATION_FAILED",
      );
    },
  );
});

describe("the language", () => {
  it("changes by itself, and the name stays", async () => {
    const person = await test.people.person();

    const answer = await person.patch("/v1/me", { locale: "ku" });

    expect(answer.body).toMatchObject({
      user: { name: "Mia Test", locale: "ku" },
    });
  });

  it.each([["de"], ["KU"], [""], [null]])("can't be %j", async (locale) => {
    const person = await test.people.person();

    expect(outcomeOf(await person.patch("/v1/me", { locale }))).toBe(
      "400 VALIDATION_FAILED",
    );
  });
});

describe("the password", () => {
  const change = async (browser: Browser, more: object = {}) =>
    browser.send().post("/api/auth/change-password", {
      currentPassword: PASSWORD,
      newPassword: "another-long-password",
      ...more,
    });

  it("needs the current one", async () => {
    const browser = await loginOf(await test.people.person());

    const answer = await change(browser, {
      currentPassword: "a-wrong-one-123",
    });

    expect(answer.status).toBe(400);
  });

  it("can end every other session with it", async () => {
    const person = await test.people.person();
    const browser = await loginOf(person);

    const answer = await change(browser, { revokeOtherSessions: true });
    browser.keep(answer);

    expect(answer.status).toBe(200);
    await person.get("/v1/me").expect(401);
    await browser.send().get("/v1/me").expect(200);
  });
});

describe("what has ended", () => {
  it("is deleted by a job, for everybody", async () => {
    const [gone, here] = [
      await test.people.person(),
      await test.people.person(),
    ];
    await pool.query(
      "update sessions set expires_at = now() - interval '1 minute' where user_id = $1",
      [gone.id],
    );
    await pool.query(
      `insert into verifications (id, identifier, value, expires_at)
       values (gen_random_uuid(), $1, 'old', now() - interval '1 minute'), (gen_random_uuid(), $1, 'new', now() + interval '1 hour')`,
      [`test:${gone.id}`],
    );

    await test.app.get(SessionService, { strict: false }).deleteEnded();

    const sessions = await pool.query(
      "select user_id from sessions where user_id in ($1, $2)",
      [gone.id, here.id],
    );
    expect(sessions.rows).toEqual([{ user_id: here.id }]);
    const links = await pool.query(
      "select value from verifications where identifier = $1",
      [`test:${gone.id}`],
    );
    expect(links.rows).toEqual([{ value: "new" }]);
  });
});
