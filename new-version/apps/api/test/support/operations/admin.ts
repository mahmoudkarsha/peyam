import type { Pool } from "pg";
import { vi } from "vitest";
import { AUTH_POOL } from "@/shared/authentication/auth.js";
import type { Email } from "@/shared/email/email-sender.js";
import type { MailServer } from "@/shared/email/mail-server.js";
import { SmtpMail } from "@/shared/email/smtp-mail.js";
import type { TestApp } from "../app.js";
import { PASSWORD, type Person } from "../people.js";
import { addSecondFactor, logInWithBoth } from "../second-factor.js";

export const MAIL = "/v1/operations/mail-settings";
export const LIMITS = "/v1/operations/limits";

/** A super admin who can prove that it is them. */
export interface Admin extends Person {
  /** What the password and the app on the phone say now. */
  readonly proof: () => { password: string; code: string };
}

/** A super admin with a second factor, logged in with both. */
export async function adminWithFactor(test: TestApp): Promise<Admin> {
  const person = await test.people.person("super-admin");
  const code = await addSecondFactor(person);
  const requests = await logInWithBoth(test, person, code);
  return {
    ...person,
    ...requests,
    proof: () => ({ password: PASSWORD, code: code() }),
  };
}

/** A code that is wrong in this and the next minutes, as good as surely. */
export function wrongCode({ proof }: Admin): string {
  const { code } = proof();
  return code.startsWith("9") ? `0${code.slice(1)}` : `9${code.slice(1)}`;
}

/** An email, and the server that it went through. */
export interface Sent extends Email {
  readonly through: MailServer;
}

/** Keeps what would go over SMTP. `publicHosts` aren't looked up; every other host really is. */
export function catchSmtp(
  { app }: TestApp,
  publicHosts: readonly string[],
): Sent[] {
  const sent: Sent[] = [];
  const smtp = app.get(SmtpMail);
  vi.spyOn(smtp, "send").mockImplementation(async (through, email) => {
    sent.push({ ...email, through });
    return Promise.resolve();
  });
  const check = SmtpMail.prototype.check.bind(smtp);
  vi.spyOn(smtp, "check").mockImplementation(async (host) =>
    publicHosts.includes(host) ? undefined : check(host),
  );
  return sent;
}

/** The other files of this worker share the database, and would get the settings. */
export async function removeSettings({ app }: TestApp): Promise<void> {
  const pool = app.get<Pool>(AUTH_POOL);
  await pool.query("delete from mail_settings");
  await pool.query("delete from platform_limits");
}
