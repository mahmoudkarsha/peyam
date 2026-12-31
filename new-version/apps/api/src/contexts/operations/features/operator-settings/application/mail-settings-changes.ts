import { Injectable } from "@nestjs/common";
import type { AuditDetails, AuditEntry } from "@/shared/audit/audit-log.js";
import type { ConfirmedPerson } from "@/shared/authentication/reauthentication.js";
import type { MailServer } from "@/shared/email/mail-server.js";
import { LiveSettings } from "@/shared/operator-settings/live-settings.js";
import { ConsoleLog } from "../../../shared/console-log.js";
import { AdminNotices } from "./ports/admin-notices.js";
import { MailChannel } from "./ports/mail-channel.js";

/** One change of the mail server. `View` is what the console shows of it. */
export interface MailChange<View> {
  readonly view: () => Promise<View>;
  /** Does it, and gives its entry in the audit log. Undefined when there was nothing to change. */
  readonly work: () => Promise<
    { action: AuditEntry["action"]; details: AuditDetails } | undefined
  >;
  /** For the audit log, before and after. */
  readonly describe: (view: View) => AuditDetails;
  /** The host that counts afterwards, for the super admins. */
  readonly hostOf: (view: View) => string | undefined;
}

/**
 * Changes of the mail server: what somebody would change first who took over a super admin's account. So each one wants a
 * {@link ConfirmedPerson}, is in the audit log, and all super admins hear about it.
 */
@Injectable()
export class MailSettingsChanges {
  constructor(
    private readonly log: ConsoleLog,
    private readonly channel: MailChannel,
    private readonly live: LiveSettings,
    private readonly notices: AdminNotices,
  ) {}

  async make<View>(
    by: ConfirmedPerson,
    change: MailChange<View>,
  ): Promise<View> {
    const { after, through, hasChanged } = await this.log.change(
      "mail-settings",
      async () => this.changeAndRecord(change),
    );
    if (hasChanged) {
      await this.live.refresh();
      this.notices.mailServerChanged(change.hostOf(after), by.email, through);
    }
    return after;
  }

  private async changeAndRecord<View>({
    view,
    work,
    describe,
  }: MailChange<View>): Promise<{
    after: View;
    through: MailServer | undefined;
    hasChanged: boolean;
  }> {
    const before = await view();
    const through = await this.channel.current();
    const done = await work();
    const after = await view();
    if (done !== undefined)
      await this.log.record({
        action: done.action,
        target: { type: "mail-settings", id: "mail" },
        before: describe(before),
        metadata: { ...describe(after), ...done.details },
      });
    return { after, through, hasChanged: done !== undefined };
  }
}
