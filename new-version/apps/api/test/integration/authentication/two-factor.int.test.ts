import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { startApp, type TestApp } from "../../support/app.js";
import { PASSWORD, type Person } from "../../support/people.js";
import { WEB } from "../../support/requests.js";
import { addSecondFactor } from "../../support/second-factor.js";

let test: TestApp;
beforeAll(async () => {
  test = await startApp();
});
afterAll(async () => test.app.close());

/** After the password, and before the code. */
const passwordOf = async (
  { email }: Pick<Person, "email">,
  headers = {},
  { stranger }: Pick<TestApp, "stranger"> = test,
) => {
  const answer = await stranger({ Origin: WEB, ...headers }).post(
    "/api/auth/sign-in/email",
    { email, password: PASSWORD },
  );
  const cookies = (answer.get("Set-Cookie") ?? []).map(
    (line) => line.split(";", 1)[0] ?? "",
  );
  const halfWay = { Origin: WEB, Cookie: cookies.join("; ") };
  return { answer, halfWay };
};

it("asks for the code of the phone before anybody is logged in", async () => {
  const person = await test.people.person();
  const code = await addSecondFactor(person);

  const { answer, halfWay } = await passwordOf(person);

  expect(answer.body).toMatchObject({ twoFactorRedirect: true });
  const before = await test.stranger(halfWay).get("/api/auth/get-session");
  expect(before.body).toBeNull();
  const second = await test
    .stranger(halfWay)
    .post("/api/auth/two-factor/verify-totp", { code: code() });
  expect(second.status).toBe(200);
  expect(second.body).toMatchObject({ user: { id: person.id } });
});

it("asks again at the next login, also when the browser wants to be trusted", async () => {
  const person = await test.people.person();
  const code = await addSecondFactor(person);
  const { halfWay } = await passwordOf(person);
  const login = await test
    .stranger(halfWay)
    .post("/api/auth/two-factor/verify-totp", {
      code: code(),
      trustDevice: true,
    });
  expect(login.status).toBe(200);
  const Cookie = (login.get("Set-Cookie") ?? [])
    .map((line) => line.split(";", 1)[0])
    .filter((cookie) => cookie?.includes("session_token") !== true)
    .join("; ");

  const { answer } = await passwordOf(person, { Cookie });

  expect(Cookie).not.toContain("trust_device");
  expect(answer.body).toMatchObject({ twoFactorRedirect: true });
});

it("still takes the code after the secret of the login was changed, and ends every login", async () => {
  const person = await test.people.person();
  const code = await addSecondFactor(person);
  const { halfWay } = await passwordOf(person);
  const before = await test
    .stranger(halfWay)
    .post("/api/auth/two-factor/verify-totp", { code: code() });
  const login = {
    Cookie: (before.get("Set-Cookie") ?? [])
      .map((line) => line.split(";", 1)[0])
      .join("; "),
  };
  await test.stranger(login).get("/v1/me").expect(200);

  vi.stubEnv("BETTER_AUTH_SECRETS", `1:${"changed-".repeat(5)}`);
  const changed = await startApp();
  try {
    await changed.stranger(login).get("/v1/me").expect(401);
    const again = await passwordOf(person, {}, changed);
    const second = await changed
      .stranger(again.halfWay)
      .post("/api/auth/two-factor/verify-totp", { code: code() });

    expect(second.body).toMatchObject({ user: { id: person.id } });
  } finally {
    await changed.app.close();
    vi.stubEnv("BETTER_AUTH_SECRETS", "");
  }
});
