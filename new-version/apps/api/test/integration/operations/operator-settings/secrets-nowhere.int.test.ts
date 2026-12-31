import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { EmailError } from "@/shared/email/email-sender.js";
import { SmtpMail } from "@/shared/email/smtp-mail.js";
import { startApp, type TestApp } from "../../../support/app.js";
import { logged } from "../../../support/logged.js";
import {
  type Admin,
  adminWithFactor,
  catchSmtp,
  MAIL,
  removeSettings,
} from "../../../support/operations/admin.js";
import { ask, expectNowhere } from "../../../support/operations/console.js";
import { PASSWORD as OWN_PASSWORD } from "../../../support/people.js";

const SMTP_PASSWORD = "smtp-password-that-nobody-logs";
const SERVER = {
  host: "mail.public.example",
  port: 587,
  username: "mailer",
  password: SMTP_PASSWORD,
  sender: "hello@public.example",
};

let test: TestApp;
let admin: Admin;
beforeAll(async () => {
  test = await startApp();
  await removeSettings(test);
  admin = await adminWithFactor(test);
});
afterAll(async () => {
  await removeSettings(test);
  await test.app.close();
});

/** Right and wrong requests with secrets in them, one after the other. */
async function tryEverything(confirmation: ReturnType<Admin["proof"]>) {
  return [
    await admin.post(`${MAIL}/send-test`, { ...SERVER, confirmation }),
    await admin.put(MAIL, { ...SERVER, confirmation }),
    await admin.put(MAIL, { ...SERVER, sender: "nobody", confirmation }),
    await admin.put(MAIL, { ...SERVER, host: "10.0.0.1", confirmation }),
    await admin.put(MAIL, { ...SERVER, extra: SMTP_PASSWORD, confirmation }),
  ];
}

it("logs no password, secret or code, also when something goes wrong", async () => {
  catchSmtp(test, [SERVER.host]);
  const send = vi.spyOn(test.app.get(SmtpMail), "send");
  send.mockRejectedValue(new EmailError("EAUTH", 535, "LOGIN_REFUSED"));
  const confirmation = admin.proof();

  let answers: Awaited<ReturnType<typeof tryEverything>> = [];
  const lines = await logged(async () => {
    answers = await tryEverything(confirmation);
    // The test email, and the notice of the change.
    await vi.waitFor(() => {
      expect(send.mock.calls.length).toBeGreaterThan(1);
    });
  });

  const states = answers.map(({ status }) => status);
  expect(states).toEqual([422, 200, 400, 422, 400]);
  expect(lines).toContain("a test email wasn't sent");
  const bodies = answers.map(({ body }): unknown => body);
  const entries = await ask("select * from audit_log");
  for (const secret of [SMTP_PASSWORD, OWN_PASSWORD])
    expectNowhere(secret, bodies, lines, entries);
  expect(lines).not.toMatch(new RegExp(String.raw`\b${confirmation.code}\b`));
});
