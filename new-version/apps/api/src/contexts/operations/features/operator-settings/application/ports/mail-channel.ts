import type { MailServer } from "@/shared/email/mail-server.js";
import type { Locale } from "@/shared/languages/locale.js";
import type { MailOrder } from "../../domain/mail-settings.js";

/** Who gets a test email. */
export interface TestReceiver {
  readonly email: string;
  readonly locale: Locale;
}

/** Mail servers, before and after they count. */
export abstract class MailChannel {
  /** @throws MailHostNotAllowedError when the app may not connect to it. */
  abstract check(host: string): Promise<void>;

  /**
   * Sends one test email with a server that isn't stored. Without a password in the order, the stored one is used: check first that it may be.
   *
   * @throws MailTestFailedError or MailHostNotAllowedError when it isn't sent.
   */
  abstract test(order: MailOrder, to: TestReceiver): Promise<void>;

  /** The server that counts in the transaction that is open. Undefined when there is none, or its password can't be read. */
  abstract current(): Promise<MailServer | undefined>;
}
