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
import { type LoginEmailJob, SEND_LOGIN_EMAIL } from "./login-mail.js";
import { LOGIN_EMAIL_TEXTS } from "./login-mail.texts.js";

/** Does the job {@link SEND_LOGIN_EMAIL}. */
@Injectable()
export class LoginMailSender implements OnModuleInit {
  private readonly logger = new Logger(LoginMailSender.name);

  constructor(
    private readonly jobs: Jobs,
    private readonly uow: UnitOfWork,
    private readonly writer: EmailWriter,
    private readonly emails: EmailSender,
  ) {}

  onModuleInit(): void {
    this.jobs.receive(SEND_LOGIN_EMAIL, async (message) => this.send(message));
  }

  private async send({ id, subject, data }: Message): Promise<void> {
    const job = data as LoginEmailJob;
    const email = await this.emailFor(subject, job);
    if (email !== undefined) await this.sendOnce(email, subject, job);
    await this.uow.query("delete from outbox where id = $1", [id]);
  }

  /** Undefined when the account is gone by now. */
  private async emailFor(
    subject: string,
    job: LoginEmailJob,
  ): Promise<Email | undefined> {
    const [user] = await this.uow.query<{ email: string; locale: Locale }>(
      "select email, locale from users where id = $1",
      [subject],
    );
    return user === undefined
      ? undefined
      : this.writer.write({
          to: user.email,
          locale: user.locale,
          texts: LOGIN_EMAIL_TEXTS[job.email],
          url: job.url,
        });
  }

  /** An address that the mail server will never take is logged, and not tried again (DES-MAIL-04a). */
  private async sendOnce(
    email: Email,
    subject: string,
    { email: kind }: LoginEmailJob,
  ): Promise<void> {
    try {
      await this.emails.send(email);
    } catch (error) {
      this.logger.error(
        { err: error, subject, email: kind },
        "an email wasn't sent",
      );
      if (!(error instanceof EmailError) || error.isWorthRepeating) throw error;
    }
  }
}
