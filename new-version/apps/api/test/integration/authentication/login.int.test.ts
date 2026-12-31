import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { LoginLibrary } from "@/shared/authentication/login-library.js";
import { oneTimeLink } from "@/shared/authentication/one-time-link.js";
import { startApp, type TestApp } from "../../support/app.js";
import { PASSWORD } from "../../support/people.js";
import { WEB } from "../../support/requests.js";

let test: TestApp;
beforeAll(async () => {
  test = await startApp();
});
afterAll(async () => test.app.close());

const fromConsole = () => test.stranger({ Origin: WEB });
const pathOf = (link: string) => link.replace("http://api.test", "");

describe("signing up", () => {
  it("sends a link, and only then lets the person in", async () => {
    const login = { email: "new@example.test", password: PASSWORD };
    const signUp = await fromConsole()
      .post("/api/auth/sign-up/email", { ...login, name: "Mia" })
      .expect(200);
    // The browser that signed up, or the link asks for a new password first.
    const cookies = (signUp.get("Set-Cookie") ?? []).map(
      (cookie) => cookie.split(";")[0],
    );
    await fromConsole().post("/api/auth/sign-in/email", login).expect(403);
    const link = await vi.waitUntil(() => test.emails.linkFor(login.email), {
      timeout: 10_000,
    });

    await fromConsole()
      .get(pathOf(link))
      .set("Cookie", cookies.join("; "))
      .expect(302);

    await fromConsole().post("/api/auth/sign-in/email", login).expect(200);
  });

  it("answers the same for an address that has an account already", async () => {
    const { email } = await test.people.person();

    const answer = await fromConsole().post("/api/auth/sign-up/email", {
      email,
      password: PASSWORD,
      name: "Somebody else",
    });

    expect(answer.status).toBe(200);
    // The cookie that every sign-up gets, and no session.
    expect(answer.get("Set-Cookie")).toEqual([
      expect.stringMatching(/^sign_up=/),
    ]);
  });
});

describe("logging in", () => {
  it("answers a wrong password in the form of all our errors", async () => {
    const { email } = await test.people.person();

    const answer = await fromConsole().post("/api/auth/sign-in/email", {
      email,
      password: "wrong-wrong-wrong",
    });

    expect(answer.status).toBe(401);
    expect(answer.type).toBe("application/problem+json");
    expect(answer.body).toMatchObject({
      status: 401,
      code: "INVALID_EMAIL_OR_PASSWORD",
    });
  });

  it("stops somebody who guesses", async () => {
    const guesser = fromConsole();
    const guess = async () =>
      guesser.post("/api/auth/sign-in/email", {
        email: "victim@example.test",
        password: "wrong-wrong-wrong",
      });
    await Promise.all([guess(), guess(), guess(), guess(), guess()]);

    const answer = await guess();

    expect(answer.status).toBe(429);
    expect(answer.body).toMatchObject({ code: "RATE_LIMITED" });
    expect(Number(answer.get("Retry-After"))).toBeGreaterThan(0);
  });

  it("ends with the logout", async () => {
    const person = await test.people.member("owner");
    await person.get("/api/auth/get-session").expect(200);

    await person.post("/api/auth/sign-out", {}).expect(200);

    const answer = await person.get("/api/auth/get-session");
    expect(answer.body).toBeNull();
  });
});

describe("the password", () => {
  it("can be chosen with a link, once", async () => {
    const { id, email } = await test.people.person();
    const link = await oneTimeLink(
      test.app.get(LoginLibrary).auth,
      id,
      `${WEB}/set-password`,
      1,
    );
    const token = new URL(link).searchParams.get("token");
    const choice = { token, newPassword: "another-long-password" };

    await fromConsole().post("/api/auth/reset-password", choice).expect(200);

    await fromConsole().post("/api/auth/reset-password", choice).expect(400);
    await fromConsole()
      .post("/api/auth/sign-in/email", { email, password: PASSWORD })
      .expect(401);
  });

  it("can't be changed to the same one", async () => {
    const person = await test.people.person();

    const answer = await person.post("/api/auth/change-password", {
      currentPassword: PASSWORD,
      newPassword: PASSWORD,
    });

    expect(answer.status).toBe(403);
    expect(answer.body).toMatchObject({ code: "SAME_PASSWORD" });
  });
});
