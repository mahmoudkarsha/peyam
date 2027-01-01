import { Redis } from "ioredis";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { startApp, type TestApp } from "../../../support/app.js";
import {
  type Admin,
  adminWithFactor,
  catchSmtp,
  MAIL,
  removeSettings,
  type Sent,
  wrongCode,
} from "../../../support/operations/admin.js";
import { codeOf } from "../../../support/operations/console.js";
import { PASSWORD } from "../../../support/people.js";

const SERVER = {
  host: "mail.public.example",
  port: 587,
  username: "mailer",
  password: "smtp-password-of-the-tests",
  sender: "hello@public.example",
};

/** Everything that wants the password and the second factor, with a body that is right without them. */
const GUARDED = [
  ["saving the mail server", "put", MAIL, SERVER],
  ["resetting the mail server", "post", `${MAIL}/reset`, {}],
  ["sending a test email", "post", `${MAIL}/send-test`, SERVER],
] as const;

let test: TestApp;
let sent: Sent[];
let admin: Admin;
beforeAll(async () => {
  test = await startApp();
  await removeSettings(test);
  sent = catchSmtp(test, [SERVER.host]);
});
beforeEach(async () => {
  admin = await adminWithFactor(test);
});
afterAll(async () => {
  await removeSettings(test);
  await test.app.close();
});

const nothingHappened = async () => {
  expect(sent).toEqual([]);
  const mail = await admin.get(MAIL).expect(200);
  expect(mail.body).toMatchObject({ source: "MAIL_CATCHER" });
};

describe.each(GUARDED)("%s", (_, method, path, body) => {
  it("is refused without a second factor, also with the right password", async () => {
    const plain = await test.people.person("super-admin");
    const confirmation = { password: PASSWORD, code: "123456" };

    const answer = await plain[method](path, { ...body, confirmation });

    expect(answer.status).toBe(403);
    // They don't even get as far as the confirmation.
    expect(codeOf(answer)).toBe("SECOND_STEP_REQUIRED");
    await nothingHappened();
  });

  it("is refused with a wrong password or a wrong code, and doesn't say which", async () => {
    const send = async (confirmation: object) =>
      admin[method](path, { ...body, confirmation });

    const one = await send({ ...admin.proof(), password: "not-the-password" });
    const two = await send({ ...admin.proof(), code: wrongCode(admin) });

    expect([one.status, two.status]).toEqual([403, 403]);
    expect(codeOf(one)).toBe("CONFIRMATION_FAILED");
    expect({ ...(one.body as object), requestId: "" }).toEqual({
      ...(two.body as object),
      requestId: "",
    });
    await nothingHappened();
  });

  it("is refused without the proof", async () => {
    const answer = await admin[method](path, body);

    expect(answer.status).toBe(400);
    await nothingHappened();
  });
});

describe("wrong tries", () => {
  const save = async (confirmation: object) =>
    admin.put(MAIL, { ...SERVER, confirmation });
  const wrong = () => ({ ...admin.proof(), code: wrongCode(admin) });

  it("are counted over all addresses together, and then the right one is refused too", async () => {
    for (const [, method, path, body] of [...GUARDED, ...GUARDED].slice(0, 5))
      // oxlint-disable-next-line no-await-in-loop -- one after the other, as somebody tries
      await admin[method](path, { ...body, confirmation: wrong() }).expect(403);

    const answer = await save(admin.proof());

    expect(answer.status).toBe(429);
    expect(Number(answer.get("Retry-After"))).toBeGreaterThan(60);
    await nothingHappened();
  });

  it("don't get through when many come at the same moment", async () => {
    const confirmation = wrong();

    const answers = await Promise.all(
      Array.from({ length: 12 }, async () => save(confirmation)),
    );

    expect(answers.filter(({ status }) => status === 429)).toHaveLength(7);
    await nothingHappened();
  });

  it("begin again at 0 after a right one", async () => {
    const reset = async (confirmation: object) =>
      admin.post(`${MAIL}/reset`, { confirmation });
    for (let i = 0; i < 4; i += 1)
      // oxlint-disable-next-line no-await-in-loop -- as above
      await reset(wrong());
    expect((await reset(admin.proof())).status).toBe(200);

    const answers = [await reset(wrong()), await reset(wrong())];

    expect(answers.map(({ status }) => status)).toEqual([403, 403]);
  });

  it("don't get through while nobody can count them", async () => {
    const lost = vi
      .spyOn(Redis.prototype, "eval")
      .mockRejectedValue(new Error("Redis is away"));

    const answer = await save(admin.proof());
    lost.mockRestore();

    expect(answer.status).toBe(429);
    await nothingHappened();
  });
});
