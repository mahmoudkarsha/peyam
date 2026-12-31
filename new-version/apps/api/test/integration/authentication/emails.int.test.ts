import type { Pool } from "pg";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { AUTH_POOL } from "@/shared/authentication/auth.js";
import { EmailError } from "@/shared/email/email-sender.js";
import { startApp, type TestApp } from "../../support/app.js";
import { WEB } from "../../support/requests.js";

let test: TestApp;
beforeAll(async () => {
  test = await startApp();
});
afterAll(async () => test.app.close());

const SOON = { timeout: 10_000 };
const waitingEmails = async () => {
  const { rows } = await test.app
    .get<Pool>(AUTH_POOL)
    .query<{ id: string }>(
      "select id from outbox where type = 'api.send-login-email'",
    );
  return rows;
};

it("sends a link for a new password, and keeps it nowhere", async () => {
  const { email } = await test.people.person();
  await test
    .stranger({ Origin: WEB })
    .post("/api/auth/request-password-reset", {
      email,
      redirectTo: `${WEB}/set-password`,
    })
    .expect(200);

  const link = await vi.waitUntil(() => test.emails.linkFor(email), SOON);

  expect(link).toContain("/api/auth/reset-password/");
  await vi.waitFor(async () => {
    expect(await waitingEmails()).toEqual([]);
  }, SOON);
});

it("doesn't try an address again that no server will ever take", async () => {
  const { email } = await test.people.person();
  const send = vi
    .spyOn(test.emails, "send")
    .mockRejectedValue(new EmailError("EENVELOPE", 550));

  await test
    .stranger({ Origin: WEB })
    .post("/api/auth/request-password-reset", { email })
    .expect(200);

  await vi.waitFor(async () => {
    expect(send).toHaveBeenCalledOnce();
    expect(await waitingEmails()).toEqual([]);
  }, SOON);
});
