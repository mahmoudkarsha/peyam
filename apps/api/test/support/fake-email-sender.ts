import { type Email, EmailSender } from "@/shared/email/email-sender.js";

/** Keeps emails instead of sending them. */
export class FakeEmailSender extends EmailSender {
  readonly sent: Email[] = [];

  send(email: Email): Promise<void> {
    this.sent.push(email);
    return Promise.resolve();
  }

  /** The link in the last email to this address. */
  linkFor(address: string): string {
    const email = this.sent.findLast(({ to }) => to === address);
    return /https?:\/\/\S+/.exec(email?.text ?? "")?.[0] ?? "";
  }
}
