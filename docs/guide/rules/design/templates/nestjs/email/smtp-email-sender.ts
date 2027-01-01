import { createTransport } from "nodemailer";
import { type Email, EmailError, EmailSender } from "./email-sender.js";

/** Where the mail server is (DES-MAIL-02). */
export interface MailSettings {
  readonly host: string;
  readonly port: number;
  /** Only the mail catcher on a developer's computer has no login. */
  readonly user?: string | undefined;
  readonly password?: string | undefined;
  readonly from: string;
}

/** Sends emails over SMTP. */
export class SmtpEmailSender extends EmailSender {
  private readonly transport;

  constructor({ host, port, user, password = "", from }: MailSettings) {
    super();
    // Without requireTLS, nodemailer sends the password readable when the server offers no encryption.
    const login =
      user === undefined
        ? {}
        : { requireTLS: true, auth: { user, pass: password } };
    this.transport = createTransport(
      {
        host,
        port,
        secure: port === 465,
        ...login,
        connectionTimeout: 5000,
        greetingTimeout: 5000,
        socketTimeout: 10_000,
        // An email is made of texts, never of a file or a page that its data names.
        disableFileAccess: true,
        disableUrlAccess: true,
      },
      { from },
    );
  }

  async send(email: Email): Promise<void> {
    try {
      await this.transport.sendMail({ ...email });
    } catch (error) {
      // Not the error itself: the server's answer often has the address in it (OBS-LOG-06a).
      const { code = "UNKNOWN", responseCode } = error as {
        code?: string;
        responseCode?: number;
      };
      throw new EmailError(code, responseCode);
    }
  }
}
