import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { Env } from "@/config/env.schema.js";
import { RECORDING_OFF, RECORDING_ON } from "../domain/notice-texts.js";
import { inSeconds, isOver, NoticeJobs, type Part } from "./notice-jobs.js";
import { Notifier } from "./notifier.js";
import { OrganizationFacts } from "./ports/organization-facts.js";
import { PushChannels } from "./push-channels.js";

/** The job that tells everybody that recording was switched on or off. Its subject is the organization. */
export const NOTIFY_OF_RECORDING = "notify-of-recording";

const LIVES_SECONDS = 60 * 60;
/** So many people in one job. */
const AT_ONCE = 100;

/** Which change it is about. */
export interface RecordingChange {
  readonly recordingEnabled: boolean;
  /** ISO 8601. */
  readonly changedAt: string;
}

/** What the job carries. */
export type RecordingJob = Part & RecordingChange;

/**
 * Tells every member, also who is connected, that calls are recorded from now on, or no longer are. It is the only notification that says
 * anything about recordings (ADR 0006). The email about it comes from the area `calls`.
 */
@Injectable()
export class RecordingNotifications {
  private readonly platformName: string;

  // oxlint-disable-next-line max-params -- Nest gives each by itself
  constructor(
    private readonly organizations: OrganizationFacts,
    private readonly notifier: Notifier,
    private readonly channels: PushChannels,
    private readonly jobs: NoticeJobs,
    config: ConfigService<Env, true>,
  ) {
    this.platformName = config.get("PLATFORM_NAME", { infer: true });
  }

  /** Inside the transaction of the event. */
  async plan(
    organizationId: string,
    { recordingEnabled, changedAt }: RecordingChange,
  ): Promise<void> {
    if (this.channels.platforms.length === 0) return;
    await this.jobs.start(organizationId, {
      name: NOTIFY_OF_RECORDING,
      subject: organizationId,
      data: {
        recordingEnabled,
        changedAt,
        until: inSeconds(LIVES_SECONDS),
      } satisfies RecordingJob,
    });
  }

  /** One part of the members. Nothing when it was switched again meanwhile: that change has notifications of its own. */
  async send(organizationId: string, data: RecordingJob): Promise<void> {
    if (isOver(data)) return;
    const { recordingEnabled, changedAt } = data;
    const newest = await this.organizations.recordingChangedAt(organizationId);
    const name = await this.organizations.nameOf(organizationId);
    if (name === undefined || newest?.toISOString() !== changedAt) return;
    const userIds = await this.organizations.membersAfter(
      organizationId,
      data.after,
      AT_ONCE,
    );
    const texts = recordingEnabled ? RECORDING_ON : RECORDING_OFF;
    const failed = await this.notifier.send({
      organizationId,
      userIds,
      platforms: this.channels.platforms,
      only: data.only,
      compose: (locale) => ({
        data: {
          type: "RECORDING_NOTICE_CHANGED",
          organizationId,
          recordingEnabled,
          changedAt,
        },
        shown: {
          title: this.platformName,
          // A function, or `$&` in a name would mean something.
          body: texts[locale].replace("{org}", () => name),
        },
        tag: `recording-${organizationId}`,
        until: new Date(data.until),
        isUrgent: false,
      }),
    });
    const job = { name: NOTIFY_OF_RECORDING, subject: organizationId, data };
    await this.jobs.again(organizationId, job, failed);
    await this.jobs.goOn(
      organizationId,
      job,
      userIds.length === AT_ONCE ? userIds.at(-1) : undefined,
    );
  }
}
