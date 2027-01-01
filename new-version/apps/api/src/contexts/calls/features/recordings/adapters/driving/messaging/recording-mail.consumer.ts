import { Injectable, Logger, type OnModuleInit } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { Env } from "@/config/env.schema.js";
import { nameForMail } from "@/shared/authentication/name-for-mail.js";
import { EmailError, EmailSender } from "@/shared/email/email-sender.js";
import { type EmailTexts, EmailWriter } from "@/shared/email/email-writer.js";
import { Jobs } from "@/shared/jobs/jobs.js";
import type { Message } from "@/shared/messaging/message.js";
import { organizationOf } from "../../../../../shared/organization-of.js";
import { SEND_RECORDING_FAILED } from "../../../application/call-recorder.service.js";
import {
  type MailReader,
  RecordingNotices,
  SEND_RECORDING_SWITCHED,
  type SendJob,
  TELL_RECORDING_SWITCHED,
  type TellJob,
} from "../../../application/recording-notices.service.js";
import {
  RECORDING_FAILED,
  RECORDING_OFF,
  RECORDING_ON,
} from "./recording-mail.texts.js";

/** Writes the emails about recordings. None of them says which call it was, or who was in it. */
@Injectable()
export class RecordingMailConsumer implements OnModuleInit {
  private readonly logger = new Logger(RecordingMailConsumer.name);

  // oxlint-disable-next-line max-params -- Nest gives each by itself
  constructor(
    private readonly jobs: Jobs,
    private readonly notices: RecordingNotices,
    private readonly writer: EmailWriter,
    private readonly emails: EmailSender,
    private readonly config: ConfigService<Env, true>,
  ) {}

  onModuleInit(): void {
    this.jobs.receive(TELL_RECORDING_SWITCHED, async (message) =>
      this.notices.tell(organizationOf(message), message.data as TellJob),
    );
    this.jobs.receive(SEND_RECORDING_SWITCHED, async (message) =>
      this.sendSwitched(organizationOf(message), message.data as SendJob),
    );
    this.jobs.receive(SEND_RECORDING_FAILED, async (message) =>
      this.sendFailed(message),
    );
  }

  private async sendSwitched(
    organizationId: string,
    job: SendJob,
  ): Promise<void> {
    const reader = await this.notices.readerOf(organizationId, job);
    const texts = job.recordingEnabled ? RECORDING_ON : RECORDING_OFF;
    if (reader !== undefined) await this.send(reader, texts, "/");
  }

  private async sendFailed(message: Message): Promise<void> {
    const { userId } = message.data as { userId: string };
    const owner = await this.notices.owner(organizationOf(message), userId);
    if (owner !== undefined)
      await this.send(owner, RECORDING_FAILED, "/recordings");
  }

  /** An address that the mail server will never take is logged, and not tried again (DES-MAIL-04a). */
  private async send(
    { userId, email, locale, organization }: MailReader,
    texts: EmailTexts,
    page: string,
  ): Promise<void> {
    try {
      await this.emails.send(
        this.writer.write({
          to: email,
          locale,
          texts,
          values: { org: nameForMail(organization) },
          url: `${this.config.get("PUBLIC_URL", { infer: true })}${page}`,
        }),
      );
    } catch (error) {
      this.logger.error(
        { err: error, userId },
        "an email about recording wasn't sent",
      );
      if (!(error instanceof EmailError) || error.isWorthRepeating) throw error;
    }
  }
}
