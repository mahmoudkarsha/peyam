import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { startApp, type TestApp } from "../../support/app.js";
import { PASSWORD } from "../../support/people.js";
import { WEB } from "../../support/requests.js";
import { newAddress } from "../../support/sign-up.js";

let test: TestApp;
beforeAll(async () => {
  test = await startApp();
});
afterAll(async () => test.app.close());

/** The subject and the HTML of the last email to this address, once it is there. */
const emailTo = async (address: string) =>
  vi.waitUntil(() => test.emails.sent.findLast(({ to }) => to === address), {
    timeout: 10_000,
  });
const signUp = async (headers: Record<string, string>, body: object = {}) => {
  const email = newAddress();
  const answer = await test
    .stranger({ Origin: WEB, ...headers })
    .post("/api/auth/sign-up/email", {
      email,
      password: PASSWORD,
      name: "Mia",
      ...body,
    });
  return { answer, email };
};

describe("the language of somebody who signs up", () => {
  it.each([
    ["the one that they chose", { "Accept-Language": "tr" }, "ku", "ku"],
    [
      "the one of their browser",
      { "Accept-Language": "de, tr;q=0.8" },
      undefined,
      "tr",
    ],
    [
      "English, when we have none of theirs",
      { "Accept-Language": "de" },
      undefined,
      "en",
    ],
    ["English, when nobody says one", {}, undefined, "en"],
  ])("is %s", async (_, headers, locale, expected) => {
    const { answer, email } = await signUp(
      headers,
      locale === undefined ? {} : { locale },
    );

    expect(answer.status).toBe(200);
    expect(answer.body).toMatchObject({ user: { locale: expected } });
    expect((await emailTo(email)).html).toContain(`lang="${expected}"`);
  });

  it("is refused when we don't have it", async () => {
    const { answer } = await signUp({}, { locale: "de" });

    expect(answer.status).toBe(400);
    expect(answer.body).toMatchObject({
      code: "VALIDATION_FAILED",
      errors: [{ field: "locale", code: "NOT_ALLOWED" }],
    });
  });

  it("doesn't tell whether the address has an account already", async () => {
    const { email } = await test.people.person();
    const headers = { "Accept-Language": "ar" };

    const known = await signUp(headers, { email });
    const unknown = await signUp(headers);

    const localeOf = ({ answer }: typeof known) =>
      (answer.body as { user: { locale: string } }).user.locale;
    expect([localeOf(known), localeOf(unknown)]).toEqual(["ar", "ar"]);
    expect(await emailTo(unknown.email)).toMatchObject({
      subject: "تأكيد عنوان بريدك الإلكتروني",
    });
  });
});

it("writes to somebody in their own language, whatever the browser says", async () => {
  const person = await test.people.person();
  await person.patch("/v1/me", { locale: "ku" }).expect(200);

  await test
    .stranger({ Origin: WEB, "Accept-Language": "tr" })
    .post("/api/auth/request-password-reset", {
      email: person.email,
      redirectTo: `${WEB}/reset-password`,
    })
    .expect(200);

  // The name is the setting `PLATFORM_NAME`.
  expect(await emailTo(person.email)).toMatchObject({
    subject: "Şîfreya xwe ya Example Chat nû bike",
  });
});
