import type { MailServer } from "@/shared/email/mail-server.js";

/** Tells all super admins about a change that every one of them should know, because it could be the work of somebody who isn't one. */
export abstract class AdminNotices {
  /**
   * Nobody waits for it, and what goes wrong is logged.
   *
   * @param host - Of the new mail server. Undefined when there is none any more.
   * @param by - The email address of whoever did it.
   * @param through - The mail server from before the change: the new one could belong to whoever made it.
   */
  abstract mailServerChanged(
    host: string | undefined,
    by: string,
    through: MailServer | undefined,
  ): void;
}
