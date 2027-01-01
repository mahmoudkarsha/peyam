import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { ServiceSettings } from "@/shared/operator-settings/service-settings.js";
import { startApp, type TestApp } from "../../../support/app.js";
import {
  type Admin,
  adminWithFactor,
  catchSmtp,
  MAIL,
  removeSettings,
  type Sent,
} from "../../../support/operations/admin.js";
import {
  ask,
  codeOf,
  expectNowhere,
  whileChanged,
} from "../../../support/operations/console.js";
import { mailOf, OTHER_HOST, SERVER, SMTP_PASSWORD } from "./mail-kit.js";

let test: TestApp;
let sent: Sent[];
let admin: Admin;
let mail: ReturnType<typeof mailOf>;
beforeAll(async () => {
  test = await startApp();
  await removeSettings(test);
  sent = catchSmtp(test, [SERVER.host, OTHER_HOST]);
  admin = await adminWithFactor(test);
  mail = mailOf(admin);
});
afterEach(async () => {
  await mail.reset();
  sent.length = 0;
});
afterAll(async () => {
  await removeSettings(test);
  await test.app.close();
});

/** Without the notices, which come a moment after a change. */
const testEmails = () =>
  sent.filter(({ subject }) => subject.startsWith("Test"));
const inUse = () => test.app.get(ServiceSettings).mailServer();

describe("the mail server", () => {
  it("is the mail catcher until one is stored, and again after a reset", async () => {
    const before = await admin.get(MAIL).expect(200);
    const saved = await mail.save({ password: SMTP_PASSWORD });
    expect(inUse()).toMatchObject({
      host: SERVER.host,
      password: SMTP_PASSWORD,
    });
    const after = await mail.reset();

    const current = { host: "mail.test", port: 1025, passwordSet: false };
    expect(before.body).toMatchObject({ source: "MAIL_CATCHER", current });
    expect(saved.body).toMatchObject({
      source: "CONSOLE",
      current: { ...SERVER, passwordSet: true },
    });
    expect(after.body).toEqual(before.body);
    expect(inUse()).toMatchObject({ host: "mail.test" });
  });

  it("counts in another process within seconds", async () => {
    const other = await startApp({ receives: false });
    try {
      await mail.save({ password: SMTP_PASSWORD });

      await vi.waitFor(
        () => {
          const server = other.app.get(ServiceSettings).mailServer();
          expect(server).toMatchObject({ host: SERVER.host });
        },
        { timeout: 5000, interval: 100 },
      );
    } finally {
      await other.app.close();
    }
  });

  it.each([
    ["localhost", "localhost"],
    ["a private address", "10.0.0.7"],
    ["our own network in IPv6", "fd00::1"],
    ["the metadata service", "169.254.169.254"],
  ])("can't be %s, neither saved nor tried", async (_, host) => {
    const answers = [
      await mail.save({ host, password: SMTP_PASSWORD }),
      await admin.get(MAIL),
    ];

    expect(answers[0]?.status).toBe(422);
    expect(codeOf(answers[0] ?? { body: {} })).toBe("MAIL_HOST_NOT_ALLOWED");
    expect(answers[1]?.body).toMatchObject({ source: "MAIL_CATCHER" });
  });

  it("needs a sender that is one address", async () => {
    for (const sender of [
      "hello",
      "a@b.example, c@d.example",
      "A\n<a@b.example>",
    ]) {
      // oxlint-disable-next-line no-await-in-loop -- one after the other
      const answer = await mail.save({ sender, password: SMTP_PASSWORD });
      expect(answer.status, sender).toBe(400);
    }
  });

  it("tells the second of two who change it at the same moment", async () => {
    await whileChanged("mail-settings", async () => {
      const answer = await mail.save({ password: SMTP_PASSWORD });

      expect(codeOf(answer)).toBe("CONCURRENT_CHANGE");
    });
    expect(inUse()).toMatchObject({ host: "mail.test" });
  });
});

describe("the stored password", () => {
  it.each([
    ["host", { host: OTHER_HOST }],
    ["port", { port: 465 }],
    ["username", { username: "somebody" }],
  ])("goes nowhere else: another %s", async (_, change) => {
    await mail.save({ password: SMTP_PASSWORD });

    const answers = [await mail.save(change), await mail.sendTest(change)];

    expect(answers.map(({ status }) => status)).toEqual([422, 422]);
    expect(answers.map(codeOf)).toEqual([
      "MAIL_PASSWORD_REQUIRED",
      "MAIL_PASSWORD_REQUIRED",
    ]);
    expect(testEmails()).toEqual([]);
    expect(inUse()).toMatchObject({
      host: SERVER.host,
      password: SMTP_PASSWORD,
    });
  });

  it("stays when only the sender changes, and is used for a test of the same server", async () => {
    await mail.save({ password: SMTP_PASSWORD });
    const sender = "news@public.example";

    expect((await mail.save({ sender })).status).toBe(200);
    expect((await mail.sendTest({ sender })).status).toBe(204);

    expect(inUse()).toMatchObject({ sender, password: SMTP_PASSWORD });
    expect(testEmails()[0]?.through).toMatchObject({
      sender,
      password: SMTP_PASSWORD,
    });
  });

  it("isn't readable anywhere", async () => {
    const saved = await mail.save({ password: SMTP_PASSWORD });
    const shown = await admin.get(MAIL);
    const rows = await ask("select * from mail_settings");
    const entries = await ask("select * from audit_log");

    expectNowhere(SMTP_PASSWORD, saved.body, shown.body, rows, entries);
  });
});
