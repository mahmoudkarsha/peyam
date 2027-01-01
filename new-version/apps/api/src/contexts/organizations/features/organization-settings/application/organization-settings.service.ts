import { Injectable } from "@nestjs/common";
import { AuditLog } from "@/shared/audit/audit-log.js";
import type { MemberCaller } from "@/shared/authentication/caller.js";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { ValidationFailedError } from "@/shared/errors/shared-errors.js";
import { EventPublisher } from "@/shared/events/event-publisher.js";
import {
  OrganizationSettingsChanged,
  RecordingSwitched,
} from "../../../shared/integration-events.js";
import {
  changedIn,
  changedSettings,
  DEFAULT_SETTINGS,
  type SettingsChanges,
  type SettingsState,
} from "../domain/organization-settings.js";
import {
  OrganizationPolicies,
  type OrganizationPolicy,
} from "./organization-policies.js";
import { ServerSettings } from "./ports/server-settings.js";
import { SettingsRepository } from "./ports/settings.repository.js";

/** What the owners of an organization decide for everybody in it. */
@Injectable()
export class OrganizationSettingsService {
  // oxlint-disable-next-line max-params -- Nest gives each by itself
  constructor(
    private readonly settings: SettingsRepository,
    private readonly policies: OrganizationPolicies,
    private readonly server: ServerSettings,
    private readonly audit: AuditLog,
    private readonly events: EventPublisher,
    private readonly uow: UnitOfWork,
  ) {}

  async get({ organizationId }: MemberCaller): Promise<OrganizationPolicy> {
    return this.policies.of(organizationId);
  }

  /**
   * @throws ValidationFailedError when nothing is sent.
   * @throws UploadLimitTooHighError when the server takes no files as large as this.
   * @throws NoRecorderError when recording is switched on, and nothing could record.
   */
  async change(
    { organizationId }: MemberCaller,
    changes: SettingsChanges,
  ): Promise<OrganizationPolicy> {
    if (Object.values(changes).every((value) => value === undefined))
      throw new ValidationFailedError([{ field: "body", code: "REQUIRED" }]);
    return this.uow.runFor(organizationId, async () => {
      // There may be no row yet that could be locked.
      await this.settings.lock(organizationId);
      const before =
        (await this.settings.find(organizationId)) ?? DEFAULT_SETTINGS;
      const now = new Date();
      const after = changedSettings(before, changes, {
        server: this.server.abilities(),
        now,
      });
      if (changedIn(before, changes).length > 0) {
        await this.settings.save(organizationId, after);
        await this.tell(organizationId, before, after);
      }
      return this.policies.within(after);
    });
  }

  private async tell(
    organizationId: string,
    before: SettingsState,
    after: SettingsState,
  ): Promise<void> {
    const changed = changedIn(before, after);
    const valuesOf = (settings: SettingsState) =>
      Object.fromEntries(changed.map((name) => [name, settings[name]]));
    await this.audit.record({
      action: "organization-settings.changed",
      target: { type: "organization", id: organizationId },
      metadata: valuesOf(after),
      before: valuesOf(before),
    });
    const { recordingEnabled, recordingChangedAt } = after;
    await this.events.publishReliably([
      new OrganizationSettingsChanged(organizationId, new Date().toISOString()),
      ...(changed.includes("recordingEnabled") &&
      recordingChangedAt !== undefined
        ? [
            new RecordingSwitched(
              organizationId,
              recordingEnabled,
              recordingChangedAt.toISOString(),
            ),
          ]
        : []),
    ]);
  }
}
