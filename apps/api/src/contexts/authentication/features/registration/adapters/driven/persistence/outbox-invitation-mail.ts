import { Inject, Injectable } from "@nestjs/common";
import { Outbox } from "@/shared/messaging/outbox.js";
import {
  type AccountInvitationJob,
  InvitationMail,
  SEND_ACCOUNT_INVITATION,
} from "../../../application/ports/invitation-mail.js";

/** Asks Nest for the web app's address, where the link of an invitation leads. */
export const SIGN_UP_ADDRESS = Symbol("Where an invited person signs up");

/** Saves the email as a job, with the change that it belongs to. */
@Injectable()
export class OutboxInvitationMail extends InvitationMail {
  constructor(
    private readonly outbox: Outbox,
    @Inject(SIGN_UP_ADDRESS) private readonly webOrigin: string,
  ) {
    super();
  }

  async send(invitation: {
    id: string;
    token: string;
    expiresAt: Date;
  }): Promise<string> {
    const query = new URLSearchParams({ invite: invitation.token });
    const link = `${this.webOrigin}/sign-up?${query.toString()}`;
    const data: AccountInvitationJob = {
      link,
      expiresAt: invitation.expiresAt.toISOString(),
    };
    await this.outbox.add({
      kind: "job",
      name: SEND_ACCOUNT_INVITATION,
      subject: invitation.id,
      data,
    });
    return link;
  }
}
