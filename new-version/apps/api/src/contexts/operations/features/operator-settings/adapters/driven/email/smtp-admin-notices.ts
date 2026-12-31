import {
  Injectable,
  Logger,
  type BeforeApplicationShutdown,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { Env } from "@/config/env.schema.js";
import { PlatformAccounts } from "@/contexts/authentication/index.js";
import { EmailWriter } from "@/shared/email/email-writer.js";
import type { MailServer } from "@/shared/email/mail-server.js";
import { SmtpMail } from "@/shared/email/smtp-mail.js";
import { AdminNotices } from "../../../application/ports/admin-notices.js";
import {
  MAIL_SERVER_CHANGED,
  MAIL_SERVER_REMOVED,
} from "./admin-notices.texts.js";

/** The page of the console on which the mail server is. */
const PAGE = "/mail";

/**
 * Sends at once, and not as a job: a job would need the password of the old mail server, which is stored nowhere any more. The SMTP
 * client gives up after some seconds, and the app waits for that before it stops.
 */
@Injectable()
export class SmtpAdminNotices
  extends AdminNotices
  implements BeforeApplicationShutdown
{
  private readonly logger = new Logger(SmtpAdminNotices.name);
  private readonly sending = new Set<Promise<void>>();

  constructor(
    private readonly mail: SmtpMail,
    private readonly writer: EmailWriter,
    private readonly accounts: PlatformAccounts,
    private readonly config: ConfigService<Env, true>,
  ) {
    super();
  }

  mailServerChanged(
    host: string | undefined,
    by: string,
    through: MailServer | undefined,
  ): void {
    if (through === undefined) {
      this.logger.warn("no mail server to tell the super admins");
      return;
    }
    const work = this.tellAll(host, by, through).catch((error: unknown) => {
      this.logger.error({ err: error }, "the super admins weren't told");
    });
    this.sending.add(work);
    void work.finally(() => this.sending.delete(work));
  }

  async beforeApplicationShutdown(): Promise<void> {
    await Promise.all(this.sending);
  }

  private async tellAll(
    host: string | undefined,
    by: string,
    through: MailServer,
  ): Promise<void> {
    const admins = await this.accounts.superAdmins();
    const origin = this.config.get("OPERATIONS_CONSOLE_ORIGIN", {
      infer: true,
    });
    const content = {
      texts: host === undefined ? MAIL_SERVER_REMOVED : MAIL_SERVER_CHANGED,
      values: { by, host: host ?? "" },
      url: `${origin}${PAGE}`,
    };
    const sent = await Promise.allSettled(
      admins.map(async ({ email: to, locale }) =>
        this.mail.send(through, this.writer.write({ to, locale, ...content })),
      ),
    );
    for (const [i, result] of sent.entries())
      if (result.status === "rejected")
        this.logger.error(
          { err: result.reason as Error, userId: admins[i]?.id },
          "a super admin wasn't told",
        );
  }
}
