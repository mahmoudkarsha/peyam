import { Injectable } from "@nestjs/common";
import { type AuditActor, AuditLog } from "@/shared/audit/audit-log.js";
import type { MemberCaller } from "@/shared/authentication/caller.js";
import { Reauthentication } from "@/shared/authentication/reauthentication.js";
import { SecondFactorNeededError } from "@/shared/authentication/reauthentication.errors.js";
import { SubscriptionEndedError } from "@/shared/authorization/read-only.js";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { ValidationFailedError } from "@/shared/errors/shared-errors.js";
import { EventPublisher } from "@/shared/events/event-publisher.js";
import {
  OrganizationSettingsChanged,
  RecordingSwitched,
} from "../../../shared/integration-events.js";
import { OrganizationPlan, PlanLetters } from "../../subscriptions/index.js";
import {
  changedIn,
  changedSettings,
  isOnlyRecordingOff,
  type SettingsChanges,
  type SettingsState,
} from "../domain/organization-settings.js";
import {
  OrganizationPolicies,
  type OrganizationPolicy,
} from "./organization-policies.js";
import { ServerSettings } from "./ports/server-settings.js";
import { SettingsNews } from "./ports/settings-news.js";
import { SettingsRepository } from "./ports/settings.repository.js";
import { toSettingsResponse } from "./settings-response.js";

/** What the owners of an organization decide for everybody in it. */
@Injectable()
export class OrganizationSettingsService {
  // oxlint-disable-next-line max-params -- Nest gives each by itself
  constructor(
    private readonly settings: SettingsRepository,
    private readonly policies: OrganizationPolicies,
    private readonly server: ServerSettings,
    private readonly plans: OrganizationPlan,
    private readonly letters: PlanLetters,
    private readonly news: SettingsNews,
    private readonly reauthentication: Reauthentication,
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
   * @throws FeatureNotInPlanError when recording is switched on, and the plan doesn't have it.
   * @throws SecondFactorNeededError when they require a second step that they don't have themselves.
   * @throws SubscriptionEndedError when the plan has ended, except for switching recording off.
   */
  async change(
    { id: callerId, organizationId }: MemberCaller,
    changes: SettingsChanges,
  ): Promise<OrganizationPolicy> {
    if (Object.values(changes).every((value) => value === undefined))
      throw new ValidationFailedError([{ field: "body", code: "REQUIRED" }]);
    if (
      changes.secondStepRequired === true &&
      !(await this.reauthentication.hasFactor(callerId))
    )
      throw new SecondFactorNeededError();
    return this.uow.runFor(organizationId, async () => {
      const plan = await this.plans.of(organizationId);
      if (plan.isReadOnly && !isOnlyRecordingOff(changes))
        throw new SubscriptionEndedError();
      // There may be no row yet that could be locked.
      await this.settings.lock(organizationId);
      const before = await this.policies.chosen(organizationId);
      const after = changedSettings(before, changes, {
        server: this.server.abilities(),
        plan: plan.limits,
        now: new Date(),
      });
      if (changedIn(before, changes).length > 0) {
        await this.settings.save(organizationId, after);
        await this.tell(organizationId, before, after);
      }
      return this.policies.within(organizationId, after);
    });
  }

  /** When the plan allows less than before: recording goes off, the members see the notice, and the owners get an email. */
  async followPlan(organizationId: string): Promise<void> {
    await this.uow.runFor(organizationId, async () => {
      await this.settings.lock(organizationId);
      const before = await this.policies.chosen(organizationId);
      const { limits } = await this.plans.of(organizationId);
      if (!before.recordingEnabled || limits.recording) return;
      const after = changedSettings(
        before,
        { recordingEnabled: false },
        { server: this.server.abilities(), plan: limits, now: new Date() },
      );
      await this.settings.save(organizationId, after);
      await this.tell(organizationId, before, after, {
        type: "SYSTEM",
        id: "plan",
      });
      await this.letters.recordingSwitchedOff(organizationId);
    });
  }

  /** As they are now, and not as they were when the event was written: of two changes, nobody is left with the older one. */
  async tellEverybody(organizationId: string): Promise<void> {
    const settings = toSettingsResponse(await this.policies.of(organizationId));
    // The change was saved long ago, and nothing is sent from inside a transaction.
    await this.uow.outside(async () =>
      this.news.changed(organizationId, settings),
    );
  }

  private async tell(
    organizationId: string,
    before: SettingsState,
    after: SettingsState,
    actor?: AuditActor,
  ): Promise<void> {
    const changed = changedIn(before, after);
    const valuesOf = (settings: SettingsState) =>
      Object.fromEntries(changed.map((name) => [name, settings[name]]));
    await this.audit.record({
      action: "organization-settings.changed",
      target: { type: "organization", id: organizationId },
      metadata: valuesOf(after),
      before: valuesOf(before),
      actor,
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
