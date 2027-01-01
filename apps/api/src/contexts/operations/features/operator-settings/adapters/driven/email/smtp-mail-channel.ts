import { Injectable, Logger } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { EmailError } from "@/shared/email/email-sender.js";
import { EmailWriter } from "@/shared/email/email-writer.js";
import type { MailServer } from "@/shared/email/mail-server.js";
import { SmtpMail } from "@/shared/email/smtp-mail.js";
import { DecryptionError } from "@/shared/encryption/secret-box.js";
import { ServiceSettings } from "@/shared/operator-settings/service-settings.js";
import { MailServerStore } from "@/shared/operator-settings/stores/mail-server-store.js";
import {
  MailChannel,
  type TestReceiver,
} from "../../../application/ports/mail-channel.js";
import type { MailOrder } from "../../../domain/mail-settings.js";
import {
  MailHostNotAllowedError,
  MailPasswordRequiredError,
  MailTestFailedError,
} from "../../../domain/operator-settings.errors.js";
import { TEST_EMAIL } from "./test-email.texts.js";

/** Sends with the app's own SMTP, which checks the address of a server from the console at each connection. */
@Injectable()
export class SmtpMailChannel extends MailChannel {
  private readonly logger = new Logger(SmtpMailChannel.name);

  // oxlint-disable-next-line max-params -- Nest gives each by itself
  constructor(
    private readonly mail: SmtpMail,
    private readonly writer: EmailWriter,
    private readonly services: ServiceSettings,
    private readonly stored: MailServerStore,
    private readonly uow: UnitOfWork,
  ) {
    super();
  }

  async check(host: string): Promise<void> {
    try {
      await this.mail.check(host);
    } catch (error) {
      if (error instanceof EmailError) throw new MailHostNotAllowedError();
      throw error;
    }
  }

  async test(
    order: MailOrder,
    { email: to, locale }: TestReceiver,
  ): Promise<void> {
    const { username: user, password, ...rest } = order;
    const isStored = user !== undefined && password === undefined;
    const server: MailServer = {
      ...rest,
      user,
      password: isStored ? await this.storedPassword(order) : password,
      isFromConsole: true,
    };
    try {
      await this.mail.send(
        server,
        this.writer.write({ to, locale, texts: TEST_EMAIL }),
      );
    } catch (error) {
      if (!(error instanceof EmailError)) throw error;
      // The code and the number of the answer, and never its words.
      this.logger.warn({ err: error }, "a test email wasn't sent");
      throw error.problem === "HOST_NOT_ALLOWED"
        ? new MailHostNotAllowedError()
        : new MailTestFailedError(error.problem);
    }
  }

  async current(): Promise<MailServer | undefined> {
    try {
      return this.services.mailServerOf((await this.stored.find()) ?? null);
    } catch (error) {
      if (!(error instanceof DecryptionError)) throw error;
      this.logger.error({ err: error }, "the mail server can't be used");
      return undefined;
    }
  }

  /** Looks again at the moment of sending: a colleague may just have changed the server, and its password goes to no other. */
  private async storedPassword(order: MailOrder): Promise<string | undefined> {
    const stored = await this.uow.run(async () => this.stored.find());
    const isSame =
      stored?.host === order.host &&
      stored.port === order.port &&
      stored.username === order.username;
    if (!isSame) throw new MailPasswordRequiredError();
    return this.services.mailServerOf(stored)?.password;
  }
}
