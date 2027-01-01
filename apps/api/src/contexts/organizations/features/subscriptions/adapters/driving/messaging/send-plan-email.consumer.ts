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
  type PlanLetter,
  SEND_PLAN_EMAIL,
} from "../../../application/ports/plan-mail.js";
import { PLAN_TEXTS } from "./plan.texts.js";

/** Does the job {@link SEND_PLAN_EMAIL}. A second run sends the same email again, which harms nobody. */
@Injectable()
export class SendPlanEmailConsumer implements OnModuleInit {
  private readonly logger = new Logger(SendPlanEmailConsumer.name);

  constructor(
    private readonly jobs: Jobs,
    private readonly uow: UnitOfWork,
    private readonly writer: EmailWriter,
    private readonly emails: EmailSender,
  ) {}

  onModuleInit(): void {
    this.jobs.receive(SEND_PLAN_EMAIL, async (message) => this.send(message));
  }

  private async send({ subject, data }: Message): Promise<void> {
    const { kind, customerName, day = "" } = data as PlanLetter;
    const [user] = await this.uow.query<{ email: string; locale: Locale }>(
      "select email, locale from users where id = $1",
      [subject],
    );
    if (user === undefined) return; // the account is gone
    await this.sendOnce(
      this.writer.write({
        to: user.email,
        locale: user.locale,
        texts: PLAN_TEXTS[kind],
        values: { customer: customerName, day },
      }),
    );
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
