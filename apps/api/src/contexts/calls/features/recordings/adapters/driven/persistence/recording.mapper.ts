import { Recording, type RecordingState } from "../../../domain/recording.js";

/** A row of `calls.recordings`. */
export interface RecordingRow {
  readonly id: string;
  readonly organizationId: string;
  readonly callId: string;
  readonly conversationId: string;
  readonly conversationType: "DIRECT" | "GROUP";
  readonly conversationName: string | null;
  readonly video: boolean;
  readonly startedBy: string;
  readonly participantIds: string[];
  readonly status: RecordingState["status"];
  readonly reference: string | null;
  readonly storageKey: string;
  readonly contentType: string | null;
  /** Postgres gives a `bigint` as a text. */
  readonly sizeBytes: string | number | null;
  readonly durationSeconds: number | null;
  readonly startedAt: Date | string;
  readonly beganAt: Date | string | null;
  readonly endedAt: Date | string | null;
}

/** Its columns. */
export const COLUMNS = `id, organization_id as "organizationId", call_id as "callId", conversation_id as "conversationId",
  conversation_type as "conversationType", conversation_name as "conversationName", video, started_by_user_id as "startedBy",
  to_json(participant_user_ids) as "participantIds", status, recorder_reference as "reference", storage_key as "storageKey",
  content_type as "contentType", size_bytes as "sizeBytes", duration_seconds as "durationSeconds",
  started_at as "startedAt", began_at as "beganAt", ended_at as "endedAt"`;

const timeOf = (value: Date | string | null): Date | undefined =>
  value === null ? undefined : new Date(value);

/** The row as the domain knows it. */
export function toRecording(row: RecordingRow): Recording {
  return Recording.restore({
    ...row,
    conversationName: row.conversationName ?? undefined,
    reference: row.reference ?? undefined,
    contentType: row.contentType ?? undefined,
    sizeBytes: row.sizeBytes === null ? undefined : Number(row.sizeBytes),
    durationSeconds: row.durationSeconds ?? undefined,
    startedAt: new Date(row.startedAt),
    beganAt: timeOf(row.beganAt),
    endedAt: timeOf(row.endedAt),
  });
}
