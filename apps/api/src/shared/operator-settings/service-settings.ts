import type { MailServer } from "@/shared/email/mail-server.js";
import type { SecretBox } from "@/shared/encryption/secret-box.js";
import type { LiveSettings } from "./live-settings.js";
import { mailPasswordOf, type StoredMailServer } from "./stored-settings.js";

/** The mail server that counts now. Only super admins set it, in the operations console. */
export class ServiceSettings {
  constructor(
    private readonly live: LiveSettings,
    private readonly box: SecretBox,
    /** Only on a developer's computer and in tests: it gets the emails while no mail server is stored. */
    readonly catcher?: MailServer,
  ) {}

  /**
   * Undefined when there is none.
   *
   * @throws DecryptionError when the stored password can't be read. It never falls back to the catcher: somebody chose this one.
   */
  mailServer(): MailServer | undefined {
    return this.mailServerOf(this.live.stored.mail);
  }

  /** The same for what somebody has just read from the database. */
  mailServerOf(mail: StoredMailServer | null): MailServer | undefined {
    if (mail === null) return this.catcher;
    const { id, host, port, username, sender } = mail;
    const sealed = mail.password_ciphertext;
    return {
      host,
      port,
      sender,
      user: username ?? undefined,
      password:
        sealed === null ? undefined : this.box.open(sealed, mailPasswordOf(id)),
      isFromConsole: true,
    };
  }
}
