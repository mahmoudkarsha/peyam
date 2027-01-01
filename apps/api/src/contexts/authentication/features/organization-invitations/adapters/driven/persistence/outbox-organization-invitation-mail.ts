import { Inject, Injectable } from "@nestjs/common";
import { Outbox } from "@/shared/messaging/outbox.js";
import {
  type OrganizationInvitationJob,
  OrganizationInvitationMail,
  SEND_ORGANIZATION_INVITATION,
} from "../../../application/ports/organization-invitation-mail.js";

/** Asks Nest for the web app's address, where the link of an invitation leads. */
export const INVITATION_ADDRESS = Symbol("Where an invited person looks");

/** Saves the email as a job, with the change that it belongs to. */
@Injectable()
export class OutboxOrganizationInvitationMail extends OrganizationInvitationMail {
  constructor(
    private readonly outbox: Outbox,
    @Inject(INVITATION_ADDRESS) private readonly webOrigin: string,
  ) {
    super();
  }

  async send(invitationId: string, token: string): Promise<void> {
    const data: OrganizationInvitationJob = {
      token,
      link: `${this.webOrigin}/invite/${token}`,
    };
    await this.outbox.add({
      kind: "job",
      name: SEND_ORGANIZATION_INVITATION,
      subject: invitationId,
      data,
    });
  }
}
