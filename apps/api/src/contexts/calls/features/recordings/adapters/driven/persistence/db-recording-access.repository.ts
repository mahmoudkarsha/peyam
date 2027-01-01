import { Injectable } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import {
  type AccessQuery,
  type RecordingAccess,
  RecordingAccessRepository,
} from "../../../application/ports/recording-access.repository.js";

/** In `calls.recording_accesses`. */
@Injectable()
export class DbRecordingAccessRepository extends RecordingAccessRepository {
  constructor(private readonly uow: UnitOfWork) {
    super();
  }

  async add(
    organizationId: string,
    { id, recordingId, userId, action, createdAt }: RecordingAccess,
  ): Promise<void> {
    await this.uow.query(
      `insert into calls.recording_accesses (id, organization_id, recording_id, user_id, action, created_at)
       values ($1, $2, $3, $4, $5, $6)`,
      [
        id,
        organizationId,
        recordingId,
        userId,
        action,
        createdAt.toISOString(),
      ],
    );
  }

  async list({
    recordingId,
    after,
    limit,
  }: AccessQuery): Promise<RecordingAccess[]> {
    const rows = await this.uow.query<
      Omit<RecordingAccess, "createdAt"> & { createdAt: Date | string }
    >(
      `select id, recording_id as "recordingId", user_id as "userId", action, created_at as "createdAt"
       from calls.recording_accesses
       where ($1::uuid is null or recording_id = $1::uuid)
         and ($2::timestamptz is null or (created_at, id) < ($2::timestamptz, $3::uuid))
       order by created_at desc, id desc limit $4`,
      [
        recordingId ?? null,
        after?.[0].toISOString() ?? null,
        after?.[1] ?? null,
        limit,
      ],
    );
    return rows.map((row) => ({ ...row, createdAt: new Date(row.createdAt) }));
  }

  async hasPlayed(
    recordingId: string,
    userId: string,
    since: Date,
  ): Promise<boolean> {
    const rows = await this.uow.query(
      `select id from calls.recording_accesses
       where recording_id = $1 and user_id = $2 and action = 'PLAY' and created_at > $3 limit 1`,
      [recordingId, userId, since.toISOString()],
    );
    return rows.length > 0;
  }
}
