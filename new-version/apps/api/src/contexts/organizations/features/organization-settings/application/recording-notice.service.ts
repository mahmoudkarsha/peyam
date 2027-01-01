import { Injectable } from "@nestjs/common";
import { AuditLog } from "@/shared/audit/audit-log.js";
import type { MemberCaller } from "@/shared/authentication/caller.js";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { NoOrganizationError } from "@/shared/errors/shared-errors.js";
import { MemberProfiles } from "../../member-profiles/index.js";
import {
  canConfirm,
  noticeFor,
  type NoticeReader,
  type RecordingNotice,
  type RecordingSwitch,
} from "../domain/recording-notice.js";
import { OrganizationPolicies } from "./organization-policies.js";

/** Tells every member that calls are recorded, or no longer are, until they say that they read it. */
@Injectable()
export class RecordingNoticeService {
  constructor(
    private readonly policies: OrganizationPolicies,
    private readonly profiles: MemberProfiles,
    private readonly audit: AuditLog,
    private readonly uow: UnitOfWork,
  ) {}

  async get(caller: MemberCaller): Promise<RecordingNotice> {
    return this.uow.runFor(caller.organizationId, async () =>
      noticeFor(
        await this.switchIn(caller.organizationId),
        await this.readerOf(caller),
      ),
    );
  }

  /** @param changedAt - Of the notice that was read. When recording was switched again since then, that one stays pending. */
  async confirm(
    caller: MemberCaller,
    changedAt: Date,
  ): Promise<RecordingNotice> {
    const { organizationId, id } = caller;
    return this.uow.runFor(organizationId, async () => {
      const current = await this.switchIn(organizationId);
      const before = noticeFor(current, await this.readerOf(caller));
      if (before.status !== "PENDING" || !canConfirm(current, changedAt))
        return before;
      await this.profiles.confirmRecording(organizationId, id, changedAt);
      const after = noticeFor(current, await this.readerOf(caller));
      if (after.status === "CONFIRMED")
        await this.audit.record({
          action: "recording-notice.confirmed",
          target: { type: "user", id },
          metadata: {
            recordingEnabled: current.recordingEnabled,
            changedAt: changedAt.toISOString(),
          },
        });
      return after;
    });
  }

  private async switchIn(organizationId: string): Promise<RecordingSwitch> {
    const { recordingEnabled, recordingChangedAt } =
      await this.policies.chosen(organizationId);
    return { recordingEnabled, changedAt: recordingChangedAt };
  }

  private async readerOf({
    organizationId,
    id,
  }: MemberCaller): Promise<NoticeReader> {
    const reader = await this.profiles.noticeReader(organizationId, id);
    // Removed since the request was let in.
    if (reader === undefined) throw new NoOrganizationError();
    return reader;
  }
}
