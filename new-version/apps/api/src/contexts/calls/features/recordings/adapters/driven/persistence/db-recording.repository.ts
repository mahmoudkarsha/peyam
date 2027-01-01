import { Injectable } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { uuidList } from "../../../../../shared/uuid-list.js";
import {
  type RecordingNumbers,
  type RecordingQuery,
  RecordingRepository,
} from "../../../application/ports/recording.repository.js";
import type { Recording } from "../../../domain/recording.js";
import { COLUMNS, type RecordingRow, toRecording } from "./recording.mapper.js";

/** Keeps them in Postgres, which shows only those of the organization that is working. */
@Injectable()
export class DbRecordingRepository extends RecordingRepository {
  constructor(private readonly uow: UnitOfWork) {
    super();
  }

  async add({ state }: Recording): Promise<void> {
    await this.uow.query(
      `insert into calls.recordings (id, organization_id, call_id, conversation_id, conversation_type, conversation_name, video,
         started_by_user_id, participant_user_ids, status, storage_key, started_at)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9::uuid[], $10, $11, $12)`,
      [
        state.id,
        state.organizationId,
        state.callId,
        state.conversationId,
        state.conversationType,
        state.conversationName ?? null,
        state.video,
        state.startedBy,
        uuidList(state.participantIds),
        state.status,
        state.storageKey,
        state.startedAt.toISOString(),
      ],
    );
  }

  async list({
    startedFrom,
    startedBefore,
    conversationId,
    userId,
    status,
    after,
    limit,
  }: RecordingQuery): Promise<Recording[]> {
    return this.read(
      `where deleted_at is null
         and ($1::timestamptz is null or started_at >= $1::timestamptz)
         and ($2::timestamptz is null or started_at < $2::timestamptz)
         and ($3::uuid is null or conversation_id = $3::uuid)
         and ($4::uuid is null or $4::uuid = any(participant_user_ids))
         and ($5::text is null or status = $5::text)
         and ($6::timestamptz is null or (started_at, id) < ($6::timestamptz, $7::uuid))
       order by started_at desc, id desc limit $8`,
      [
        startedFrom?.toISOString() ?? null,
        startedBefore?.toISOString() ?? null,
        conversationId ?? null,
        userId ?? null,
        status ?? null,
        after?.[0].toISOString() ?? null,
        after?.[1] ?? null,
        limit,
      ],
    );
  }

  async find(id: string): Promise<Recording | undefined> {
    const [found] = await this.read("where id = $1 and deleted_at is null", [
      id,
    ]);
    return found;
  }

  async lock(id: string): Promise<Recording | undefined> {
    const [found] = await this.read(
      "where id = $1 and deleted_at is null for update",
      [id],
    );
    return found;
  }

  async lockOfCall(callId: string): Promise<Recording | undefined> {
    const [found] = await this.read(
      "where call_id = $1 and deleted_at is null for update",
      [callId],
    );
    return found;
  }

  async save({ state }: Recording): Promise<void> {
    await this.uow.query(
      `update calls.recordings set participant_user_ids = $2::uuid[], status = $3, recorder_reference = $4, content_type = $5,
         size_bytes = $6, duration_seconds = $7, began_at = $8, ended_at = $9, updated_at = now() where id = $1`,
      [
        state.id,
        uuidList(state.participantIds),
        state.status,
        state.reference ?? null,
        state.contentType ?? null,
        state.sizeBytes ?? null,
        state.durationSeconds ?? null,
        state.beganAt?.toISOString() ?? null,
        state.endedAt?.toISOString() ?? null,
      ],
    );
  }

  async hide(id: string): Promise<number> {
    const [row] = await this.uow.query<{ bytes: string | null }>(
      `update calls.recordings set deleted_at = now(), updated_at = now() where id = $1 and deleted_at is null
       returning case when status = 'READY' then size_bytes end as bytes`,
      [id],
    );
    return Number(row?.bytes ?? 0);
  }

  async keyOfHidden(id: string): Promise<string | undefined> {
    const [row] = await this.uow.query<{ key: string }>(
      "select storage_key as key from calls.recordings where id = $1 and deleted_at is not null",
      [id],
    );
    return row?.key;
  }

  async remove(id: string): Promise<void> {
    await this.uow.query("delete from calls.recordings where id = $1", [id]);
  }

  async endedBefore(time: Date, limit: number): Promise<string[]> {
    const rows = await this.uow.query<{ id: string }>(
      `select id from calls.recordings where deleted_at is null and status <> 'RECORDING'
         and coalesce(ended_at, started_at) < $1 order by started_at, id limit $2 for update`,
      [time.toISOString(), limit],
    );
    return rows.map(({ id }) => id);
  }

  async anyWritten(
    limit: number,
  ): Promise<{ id: string; storageKey: string }[]> {
    return this.uow.query(
      `select id, storage_key as "storageKey" from calls.recordings
       where status <> 'RECORDING' or deleted_at is not null or started_at < now() - interval '6 hours' order by id limit $1`,
      [limit],
    );
  }

  async isAnyLeft(): Promise<boolean> {
    const rows = await this.uow.query(
      "select id from calls.recordings limit 1",
    );
    return rows.length > 0;
  }

  async numbers(): Promise<RecordingNumbers> {
    const [row] = await this.uow.query<{ count: string; bytes: string }>(
      `select count(*) as count, coalesce(sum(size_bytes), 0) as bytes from calls.recordings
       where deleted_at is null and status = 'READY'`,
    );
    return {
      count: Number(row?.count ?? 0),
      sizeBytes: Number(row?.bytes ?? 0),
    };
  }

  private async read(
    condition: string,
    values: readonly unknown[],
  ): Promise<Recording[]> {
    const rows = await this.uow.query<RecordingRow>(
      `select ${COLUMNS} from calls.recordings ${condition}`,
      values,
    );
    return rows.map(toRecording);
  }
}
