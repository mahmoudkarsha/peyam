import { expect, it, vi } from "vitest";
import type { ServiceSettings } from "@/shared/operator-settings/service-settings.js";
import { CurrentEmailSender } from "./current-email-sender.js";
import type { MailServer } from "./mail-server.js";
import type { SmtpMail } from "./smtp-mail.js";

const EMAIL = { to: "a@b.example", subject: "Hello", text: "", html: "" };
const serverAt = (host: string): MailServer => ({
  host,
  port: 587,
  sender: "a@b.example",
  isFromConsole: true,
});

it("asks for the mail server with each email, and says when there is none", async () => {
  const mailServer = vi.fn<() => MailServer | undefined>();
  const send = vi.fn(async () => Promise.resolve());
  const sender = new CurrentEmailSender(
    { mailServer } as unknown as ServiceSettings,
    { send } as unknown as SmtpMail,
  );

  mailServer.mockReturnValueOnce(serverAt("one"));
  await sender.send(EMAIL);
  mailServer.mockReturnValueOnce(serverAt("two"));
  await sender.send(EMAIL);
  mailServer.mockReturnValueOnce(undefined);

  // The code is what the list of failed jobs shows.
  await expect(sender.send(EMAIL)).rejects.toMatchObject({
    code: "MAIL_SERVER_MISSING",
  });
  expect(send.mock.calls).toEqual([
    [serverAt("one"), EMAIL],
    [serverAt("two"), EMAIL],
  ]);
});
