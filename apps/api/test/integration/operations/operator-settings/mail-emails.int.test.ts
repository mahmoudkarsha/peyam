import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { EmailError } from "@/shared/email/email-sender.js";
import { SmtpMail } from "@/shared/email/smtp-mail.js";
import { ServiceSettings } from "@/shared/operator-settings/service-settings.js";
import { startApp, type TestApp } from "../../../support/app.js";
import {
  type Admin,
  adminWithFactor,
  catchSmtp,
  removeSettings,
  type Sent,
} from "../../../support/operations/admin.js";
import {
  type AuditRow,
  codeOf,
  entriesAbout,
  expectNowhere,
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

describe("a test email", () => {
  it("goes to the super admin who asks, through the server of the form, and stores nothing", async () => {
    const answer = await mail.sendTest({
      host: OTHER_HOST,
      password: "typed-in",
    });

    expect(answer.status).toBe(204);
    expect(testEmails()).toHaveLength(1);
    expect(testEmails()[0]).toMatchObject({
      to: admin.email,
      through: { host: OTHER_HOST, password: "typed-in", isFromConsole: true },
    });
    expect(inUse()).toMatchObject({ host: "mail.test" });
  });

  it("says in our words what is wrong", async () => {
    vi.spyOn(test.app.get(SmtpMail), "send").mockRejectedValueOnce(
      new EmailError("EAUTH", 535, "LOGIN_REFUSED"),
    );

    const answer = await mail.sendTest({ password: "wrong" });

    expect(answer.status).toBe(422);
    expect(answer.body).toMatchObject({
      code: "MAIL_TEST_FAILED",
      reason: "LOGIN_REFUSED",
    });
    expect(JSON.stringify(answer.body)).not.toContain("535");
  });

  it("goes to no host whose name leads into our network by now", async () => {
    vi.spyOn(test.app.get(SmtpMail), "send").mockRejectedValueOnce(
      new EmailError("HOST_NOT_ALLOWED", undefined, "HOST_NOT_ALLOWED"),
    );

    const answer = await mail.sendTest({ password: "typed-in" });

    expect(codeOf(answer)).toBe("MAIL_HOST_NOT_ALLOWED");
  });
});

describe("a change", () => {
  /** Not those of the reset after the last test. */
  const notices = () =>
    sent.filter(({ text }) => text.includes(`now: ${SERVER.host}`));

  it("is told to all super admins, through the server from before", async () => {
    const colleague = await test.people.superAdmin();

    await mail.save({ password: SMTP_PASSWORD });
    await vi.waitFor(() => {
      expect(notices().map(({ to }) => to)).toEqual(
        expect.arrayContaining([admin.email, colleague.email]),
      );
    });

    expect(new Set(notices().map(({ through }) => through.host))).toEqual(
      new Set(["mail.test"]),
    );
    expect(notices()[0]?.text).toContain(admin.email);
    expectNowhere(
      SMTP_PASSWORD,
      notices().map(({ text, html }) => [text, html]),
    );
  });

  it("stands when nobody can be told", async () => {
    const send = vi.spyOn(test.app.get(SmtpMail), "send");
    send.mockRejectedValue(new EmailError("ECONNECTION"));
    try {
      const answer = await mail.save({ password: SMTP_PASSWORD });

      expect(answer.status).toBe(200);
      await vi.waitFor(() => {
        expect(send).toHaveBeenCalled();
      });
      expect(inUse()).toMatchObject({ host: SERVER.host });
    } finally {
      vi.restoreAllMocks();
      sent = catchSmtp(test, [SERVER.host, OTHER_HOST]);
    }
  });

  it("is in the audit log with who, before and after, and without addresses", async () => {
    await mail.save({ password: SMTP_PASSWORD });
    await mail.reset();

    const all = await entriesAbout("mail");
    const [updated, reset] = all.slice(-2) as [AuditRow, AuditRow];
    expect(updated).toMatchObject({
      action: "mail-settings.updated",
      actor_id: admin.id,
      before: { source: "MAIL_CATCHER", host: "mail.test" },
      after: { source: "CONSOLE", host: SERVER.host, passwordChange: "set" },
    });
    expect(reset).toMatchObject({
      action: "mail-settings.reset",
      after: { source: "MAIL_CATCHER", passwordChange: "removed" },
    });
    expectNowhere("@public.example", updated, reset);
  });
});
