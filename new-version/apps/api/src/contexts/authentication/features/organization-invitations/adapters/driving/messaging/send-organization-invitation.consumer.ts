import { Injectable, Logger, type OnModuleInit } from "@nestjs/common";
import { nameForMail } from "@/shared/authentication/name-for-mail.js";
import { hashOfToken } from "@/shared/authentication/token-hash.js";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { EmailError, EmailSender } from "@/shared/email/email-sender.js";
import { EmailWriter } from "@/shared/email/email-writer.js";
import { Jobs } from "@/shared/jobs/jobs.js";
import type { Message } from "@/shared/messaging/message.js";
import {
  type OrganizationInvitationJob,
  SEND_ORGANIZATION_INVITATION,
} from "../../../application/ports/organization-invitation-mail.js";
import {
  type FoundInvitation,
  OrganizationInvitationRepository,
} from "../../../application/ports/organization-invitation.repository.js";
import { statusOf } from "../../../domain/organization-invitation.js";
import { ORGANIZATION_INVITATION } from "./organization-invitation.texts.js";

/** Does the job {@link SEND_ORGANIZATION_INVITATION}. A second run sends the same link again, which harms nobody. */
@Injectable()
export class SendOrganizationInvitationConsumer implements OnModuleInit {
  private readonly logger = new Logger(SendOrganizationInvitationConsumer.name);

  // oxlint-disable-next-line max-params -- Nest gives each by itself
  constructor(
    private readonly jobs: Jobs,
    private readonly invitations: OrganizationInvitationRepository,
    private readonly uow: UnitOfWork,
    private readonly writer: EmailWriter,
    private readonly emails: EmailSender,
  ) {}

  onModuleInit(): void {
    this.jobs.receive(SEND_ORGANIZATION_INVITATION, async (message) =>
      this.send(message),
    );
  }

  private async send({ id, data }: Message): Promise<void> {
    const { token, link } = data as OrganizationInvitationJob;
    // Nothing is found when it was sent again in the meantime: that link has an email of its own.
    const found = await this.invitations.findByToken(hashOfToken(token));
    if (
      found !== undefined &&
      statusOf(found.invitation, new Date()) === "PENDING"
    )
      await this.sendTo(found, link);
    // The job holds the secret of the link.
    await this.uow.query("delete from outbox where id = $1", [id]);
  }

  /** An address that the mail server will never take is logged, and not tried again (DES-MAIL-04a). */
  private async sendTo(
    { invitation, organization }: FoundInvitation,
    url: string,
  ): Promise<void> {
    const { id, email, locale, invitedBy, expiresAt } = invitation;
    try {
      await this.emails.send(
        this.writer.write({
          to: email,
          locale,
          texts: ORGANIZATION_INVITATION,
          values: {
            inviter: nameForMail(invitedBy.name),
            org: nameForMail(organization.name),
            date: expiresAt.toISOString().slice(0, "2026-01-31".length),
          },
          url,
        }),
      );
    } catch (error) {
      this.logger.error(
        { err: error, invitationId: id },
        "an invitation wasn't sent",
      );
      if (!(error instanceof EmailError) || error.isWorthRepeating) throw error;
    }
  }
}
