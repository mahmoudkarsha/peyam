import { randomUUIDv7 } from "node:crypto";
import { Injectable } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { SettingsRepository } from "../../../application/ports/settings.repository.js";
import type { SettingsState } from "../../../domain/organization-settings.js";

interface Row {
  single_device: boolean;
  max_upload_size_bytes: string | number;
  calls_enabled: boolean;
  video_enabled: boolean;
  group_calls_enabled: boolean;
  screen_sharing_enabled: boolean;
  max_call_participants: number;
  recording_enabled: boolean;
  recording_changed_at: Date | string | null;
  recording_retention_days: number | null;
  second_step_required: boolean;
}

/**
 * `organizations.organization_settings`. An organization gets its row with the first change. The second step is in the table of the login,
 * because it is asked for before anybody works for an organization.
 */
@Injectable()
export class DbSettingsRepository extends SettingsRepository {
  constructor(private readonly uow: UnitOfWork) {
    super();
  }

  async lock(organizationId: string): Promise<void> {
    await this.uow.query(
      "select pg_advisory_xact_lock(hashtextextended($1, 0))",
      [`organization-settings:${organizationId}`],
    );
  }

  async find(organizationId: string): Promise<SettingsState | undefined> {
    const [row] = await this.uow.query<Row>(
      `select s.*, o.second_step_required from organizations.organization_settings s
       join organizations o on o.id = s.organization_id where s.organization_id = $1`,
      [organizationId],
    );
    return row === undefined ? undefined : toSettings(row);
  }

  async save(organizationId: string, settings: SettingsState): Promise<void> {
    await this.uow.query(
      `insert into organizations.organization_settings
         (id, organization_id, single_device, max_upload_size_bytes, calls_enabled, video_enabled, group_calls_enabled,
          screen_sharing_enabled, max_call_participants, recording_enabled, recording_changed_at, recording_retention_days)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
       on conflict (organization_id) do update set
         single_device = excluded.single_device, max_upload_size_bytes = excluded.max_upload_size_bytes,
         calls_enabled = excluded.calls_enabled, video_enabled = excluded.video_enabled,
         group_calls_enabled = excluded.group_calls_enabled, screen_sharing_enabled = excluded.screen_sharing_enabled,
         max_call_participants = excluded.max_call_participants, recording_enabled = excluded.recording_enabled,
         recording_changed_at = excluded.recording_changed_at, recording_retention_days = excluded.recording_retention_days,
         updated_at = now()`,
      [
        randomUUIDv7(),
        organizationId,
        settings.singleDevice,
        settings.maxUploadSizeBytes,
        settings.callsEnabled,
        settings.videoEnabled,
        settings.groupCallsEnabled,
        settings.screenSharingEnabled,
        settings.maxCallParticipants,
        settings.recordingEnabled,
        settings.recordingChangedAt?.toISOString() ?? null,
        settings.recordingRetentionDays,
      ],
    );
    await this.uow.query(
      `update organizations set second_step_required = $2, updated_at = now()
       where id = $1 and second_step_required <> $2`,
      [organizationId, settings.secondStepRequired],
    );
  }
}

function toSettings(row: Row): SettingsState {
  return {
    singleDevice: row.single_device,
    // The driver gives a bigint as a text.
    maxUploadSizeBytes: Number(row.max_upload_size_bytes),
    callsEnabled: row.calls_enabled,
    videoEnabled: row.video_enabled,
    groupCallsEnabled: row.group_calls_enabled,
    screenSharingEnabled: row.screen_sharing_enabled,
    maxCallParticipants: row.max_call_participants,
    recordingEnabled: row.recording_enabled,
    recordingChangedAt:
      row.recording_changed_at === null
        ? undefined
        : new Date(row.recording_changed_at),
    recordingRetentionDays: row.recording_retention_days,
    secondStepRequired: row.second_step_required,
  };
}
