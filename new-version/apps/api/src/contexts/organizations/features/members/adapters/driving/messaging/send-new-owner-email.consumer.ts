import { Injectable, Logger, type OnModuleInit } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { Env } from "@/config/env.schema.js";
import { nameForMail } from "@/shared/authentication/name-for-mail.js";
import {
  type Email,
  EmailError,
  EmailSender,
} from "@/shared/email/email-sender.js";
import { EmailWriter } from "@/shared/email/email-writer.js";
import { Jobs } from "@/shared/jobs/jobs.js";
import type { Message } from "@/shared/messaging/message.js";
import { MailReaders } from "../../../application/mail-readers.js";
import {
  type NewOwnerLetter,
  SEND_NEW_OWNER_EMAIL,
} from "../../../application/ports/owner-mail.js";
import { NEW_OWNER } from "./new-owner.texts.js";

/** Does the job {@link SEND_NEW_OWNER_EMAIL}. A second run sends the same email again, which harms nobody. */
@Injectable()
export class SendNewOwnerEmailConsumer implements OnModuleInit {
  private readonly logger = new Logger(SendNewOwnerEmailConsumer.name);

  // oxlint-disable-next-line max-params -- Nest gives each by itself
  constructor(
    private readonly jobs: Jobs,
    private readonly readers: MailReaders,
    private readonly writer: EmailWriter,
    private readonly emails: EmailSender,
    private readonly config: ConfigService<Env, true>,
  ) {}

  onModuleInit(): void {
    this.jobs.receive(SEND_NEW_OWNER_EMAIL, async (message) =>
      this.send(message),
    );
  }

  /** Nothing when one of the two isn't an owner any more. */
  private async send({ subject: userId, data }: Message): Promise<void> {
    const { organizationId, newOwnerId } = data as NewOwnerLetter;
    const owners = await this.readers.owners(organizationId);
    const reader = owners.find((owner) => owner.userId === userId);
    const newcomer = owners.find((owner) => owner.userId === newOwnerId);
    const organization = await this.readers.nameOf(organizationId);
    if (!reader || !newcomer || organization === undefined) return;
    await this.sendOnce(
      this.writer.write({
        to: reader.email,
        locale: reader.locale,
        texts: NEW_OWNER,
        values: {
          name: nameForMail(newcomer.name),
          email: newcomer.email,
          org: nameForMail(organization),
        },
        url: `${this.config.get("PUBLIC_URL", { infer: true })}/administration/members`,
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
