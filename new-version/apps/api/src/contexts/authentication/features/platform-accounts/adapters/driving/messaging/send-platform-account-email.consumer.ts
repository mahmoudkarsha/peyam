import { Injectable, Logger, type OnModuleInit } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import {
  type Email,
  EmailError,
  EmailSender,
} from "@/shared/email/email-sender.js";
import { EmailWriter } from "@/shared/email/email-writer.js";
import { Jobs } from "@/shared/jobs/jobs.js";
import type { Locale } from "@/shared/languages/locale.js";
import type { Message } from "@/shared/messaging/message.js";
import {
  type AccountEmailJob,
  SEND_PLATFORM_ACCOUNT_EMAIL,
} from "../../../application/ports/account-mail.js";
import { OWNER_WELCOME } from "./owner-welcome.texts.js";

/** Does the job {@link SEND_PLATFORM_ACCOUNT_EMAIL}. A second run sends the same email again, which harms nobody. */
@Injectable()
export class SendPlatformAccountEmailConsumer implements OnModuleInit {
  private readonly logger = new Logger(SendPlatformAccountEmailConsumer.name);

  constructor(
    private readonly jobs: Jobs,
    private readonly uow: UnitOfWork,
    private readonly writer: EmailWriter,
    private readonly emails: EmailSender,
  ) {}

  onModuleInit(): void {
    this.jobs.receive(SEND_PLATFORM_ACCOUNT_EMAIL, async (message) =>
      this.send(message),
    );
  }

  private async send({ id, subject, data }: Message): Promise<void> {
    const { url, organizationName } = data as AccountEmailJob;
    const [user] = await this.uow.query<{ email: string; locale: Locale }>(
      "select email, locale from users where id = $1",
      [subject],
    );
    if (user !== undefined)
      await this.sendOnce(
        this.writer.write({
          to: user.email,
          locale: user.locale,
          texts: OWNER_WELCOME,
          values: { org: organizationName },
          url,
        }),
      );
    await this.uow.query("delete from outbox where id = $1", [id]);
  }

  /** An address that the mail server will never take is logged, and not tried again (DES-MAIL-04a). */
  private async sendOnce(email: Email): Promise<void> {
    try {
      await this.emails.send(email);
    } catch (error) {
      this.logger.error({ err: error }, "an email wasn't sent");
      if (!(error instanceof EmailError) || error.isWorthRepeating) throw error;
    }
  }
}
