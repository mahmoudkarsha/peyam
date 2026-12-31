import { Injectable, Logger, type OnModuleInit } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { EmailError, EmailSender } from "@/shared/email/email-sender.js";
import { EmailWriter } from "@/shared/email/email-writer.js";
import { Jobs } from "@/shared/jobs/jobs.js";
import type { Locale } from "@/shared/languages/locale.js";
import type { Message } from "@/shared/messaging/message.js";
import {
  type AccountInvitationJob,
  SEND_ACCOUNT_INVITATION,
} from "../../../application/ports/invitation-mail.js";
import { ACCOUNT_INVITATION } from "./account-invitation.texts.js";

/** Who gets it, in which language. */
interface Invitee {
  readonly email: string;
  readonly locale: Locale;
}

/** Does the job {@link SEND_ACCOUNT_INVITATION}. A second run sends the same link again, which harms nobody. */
@Injectable()
export class SendAccountInvitationConsumer implements OnModuleInit {
  private readonly logger = new Logger(SendAccountInvitationConsumer.name);

  constructor(
    private readonly jobs: Jobs,
    private readonly uow: UnitOfWork,
    private readonly writer: EmailWriter,
    private readonly emails: EmailSender,
  ) {}

  onModuleInit(): void {
    this.jobs.receive(SEND_ACCOUNT_INVITATION, async (message) =>
      this.send(message),
    );
  }

  private async send({ id, subject, data }: Message): Promise<void> {
    const { link, expiresAt } = data as AccountInvitationJob;
    // Nothing is sent for an invitation that was revoked or used in the meantime.
    const [found] = await this.uow.query<Invitee>(
      `select email, locale from authentication.account_invitations
       where id = $1 and accepted_at is null and revoked_at is null and expires_at > now()`,
      [subject],
    );
    if (found !== undefined) await this.sendTo(found, link, expiresAt);
    await this.uow.query("delete from outbox where id = $1", [id]);
  }

  /** An address that the mail server will never take is logged, and not tried again (DES-MAIL-04a). */
  private async sendTo(
    { email: to, locale }: Invitee,
    url: string,
    expiresAt: string,
  ): Promise<void> {
    try {
      await this.emails.send(
        this.writer.write({
          to,
          locale,
          texts: ACCOUNT_INVITATION,
          values: { date: expiresAt.slice(0, "2026-01-31".length) },
          url,
        }),
      );
    } catch (error) {
      this.logger.error({ err: error }, "an invitation wasn't sent");
      if (!(error instanceof EmailError) || error.isWorthRepeating) throw error;
    }
  }
}
