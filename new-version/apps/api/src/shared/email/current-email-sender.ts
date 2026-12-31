import type { ServiceSettings } from "@/shared/operator-settings/service-settings.js";
import {
  type Email,
  EmailSender,
  MailServerMissingError,
} from "./email-sender.js";
import type { SmtpMail } from "./smtp-mail.js";

/** Sends each email with the mail server that counts at that moment: a super admin can change it at any time. */
export class CurrentEmailSender extends EmailSender {
  constructor(
    private readonly services: ServiceSettings,
    private readonly mail: SmtpMail,
  ) {
    super();
  }

  async send(email: Email): Promise<void> {
    const server = this.services.mailServer();
    if (server === undefined) throw new MailServerMissingError();
    await this.mail.send(server, email);
  }
}
