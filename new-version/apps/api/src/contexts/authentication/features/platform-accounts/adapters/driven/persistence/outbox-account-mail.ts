import { Inject, Injectable } from "@nestjs/common";
import { LoginLibrary } from "@/shared/authentication/login-library.js";
import { oneTimeLink } from "@/shared/authentication/one-time-link.js";
import { Outbox } from "@/shared/messaging/outbox.js";
import {
  type AccountEmailJob,
  AccountMail,
  SEND_PLATFORM_ACCOUNT_EMAIL,
} from "../../../application/ports/account-mail.js";

/** Asks Nest for the page of the web app on which somebody chooses a new password. */
export const PASSWORD_PAGE = Symbol("Where somebody chooses a password");

const LINK_HOURS = 7 * 24;

/** Saves the email as a job, with the change that it belongs to. */
@Injectable()
export class OutboxAccountMail extends AccountMail {
  constructor(
    private readonly outbox: Outbox,
    private readonly library: LoginLibrary,
    @Inject(PASSWORD_PAGE) private readonly page: string,
  ) {
    super();
  }

  async accountMade(userId: string, organizationName: string): Promise<void> {
    const { auth } = this.library;
    const url = await oneTimeLink(auth, userId, this.page, LINK_HOURS);
    const data: AccountEmailJob = { url, organizationName };
    await this.outbox.add({
      kind: "job",
      name: SEND_PLATFORM_ACCOUNT_EMAIL,
      subject: userId,
      data,
    });
  }
}
