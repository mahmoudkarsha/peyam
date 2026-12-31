import type { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AUTH_POOL } from "@/shared/authentication/auth.js";
import { startApp, type TestApp } from "../../support/app.js";
import { PASSWORD } from "../../support/people.js";
import { WEB } from "../../support/requests.js";

const DAY = 86_400;

let test: TestApp;
let pool: Pool;
beforeAll(async () => {
  test = await startApp();
  pool = test.app.get<Pool>(AUTH_POOL);
});
afterAll(async () => test.app.close());

const secondsLeft = async (userId: string) => {
  const { rows } = await pool.query<{ left: number }>(
    "select extract(epoch from expires_at - now())::int as left from sessions where user_id = $1",
    [userId],
  );
  return rows[0]?.left ?? 0;
};

describe("a session", () => {
  it("lasts 30 days, and longer when somebody comes back", async () => {
    const person = await test.people.person();
    expect(await secondsLeft(person.id)).toBeGreaterThan(30 * DAY - 60);
    expect(await secondsLeft(person.id)).toBeLessThanOrEqual(30 * DAY);
    await pool.query(
      "update sessions set expires_at = now() + interval '5 days' where user_id = $1",
      [person.id],
    );

    await person.get("/api/auth/get-session").expect(200);

    expect(await secondsLeft(person.id)).toBeGreaterThan(30 * DAY - 60);
  });
});

describe("an app on a phone, which keeps no cookies", () => {
  it("sends the token of the answer, for our endpoints and for those of the library", async () => {
    const { id, email } = await test.people.member("owner");
    const login = await test
      .stranger({ Origin: WEB })
      .post("/api/auth/sign-in/email", { email, password: PASSWORD })
      .expect(200);
    const phone = test.stranger({
      Authorization: `Bearer ${login.get("set-auth-token") ?? ""}`,
    });

    const me = await phone.get("/v1/me").expect(200);
    const session = await phone.get("/api/auth/get-session").expect(200);

    expect(me.body).toMatchObject({ user: { id } });
    expect(session.body).toMatchObject({ user: { id } });
  });

  it("can change something without the address of a website", async () => {
    const person = await test.people.person();
    const phone = test.stranger({
      Authorization: `Bearer ${decodeURIComponent(person.session)}`,
    });

    await phone.patch("/v1/me", { name: "Tom" }).expect(200);

    await phone.post("/api/auth/sign-out", {}).expect(200);
    await phone.get("/v1/me").expect(401);
  });

  it.each([["wrong"], [""], ["wrong.signature"]])(
    "gets nothing for a token that is none: %j",
    async (token) => {
      const phone = test.stranger({ Authorization: `Bearer ${token}` });

      await phone.get("/v1/me").expect(401);
    },
  );

  it("gets nothing for the token without its signature", async () => {
    const person = await test.people.person();
    const [unsigned = ""] = decodeURIComponent(person.session).split(".");

    await test
      .stranger({ Authorization: `Bearer ${unsigned}` })
      .get("/v1/me")
      .expect(401);
  });
});
