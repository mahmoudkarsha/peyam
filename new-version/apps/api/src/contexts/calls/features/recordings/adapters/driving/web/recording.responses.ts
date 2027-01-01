import type { Person } from "../../../../../shared/person.js";
import { personOf } from "../../../../../shared/person-of.js";
import type { AccessAction } from "../../../application/ports/recording-access.repository.js";
import type {
  AccessView,
  RecordingView,
} from "../../../application/recording.service.js";
import type { RecordingStatus } from "../../../domain/recording.js";

/** A recording. Where its file is stays out of it. */
export interface RecordingResponse {
  id: string;
  callId: string;
  conversationId: string;
  conversationType: "DIRECT" | "GROUP";
  conversationName?: string | undefined;
  video: boolean;
  startedBy: Person;
  participants: Person[];
  status: RecordingStatus;
  startedAt: string;
  endedAt?: string | undefined;
  durationSeconds?: number | undefined;
  contentType?: string | undefined;
  sizeBytes?: number | undefined;
  expiresAt?: string | undefined;
}

/** Field by field, so that the key of the file can't slip in. */
export function toRecordingResponse({
  state,
  people,
  expiresAt,
}: RecordingView): RecordingResponse {
  return {
    id: state.id,
    callId: state.callId,
    conversationId: state.conversationId,
    conversationType: state.conversationType,
    conversationName: state.conversationName,
    video: state.video,
    startedBy: personOf(people, state.startedBy),
    participants: state.participantIds.map((id) => personOf(people, id)),
    status: state.status,
    startedAt: state.startedAt.toISOString(),
    endedAt: state.endedAt?.toISOString(),
    durationSeconds: state.durationSeconds,
    contentType: state.contentType,
    sizeBytes: state.sizeBytes,
    expiresAt: expiresAt?.toISOString(),
  };
}

/** Who did what with a recording. */
export interface RecordingAccessResponse {
  id: string;
  recordingId: string;
  person: Person;
  action: AccessAction;
  createdAt: string;
}

/** With the person in the place of the ID. */
export const toAccessResponse = ({
  access: { id, recordingId, userId, action, createdAt },
  people,
}: AccessView): RecordingAccessResponse => ({
  id,
  recordingId,
  person: personOf(people, userId),
  action,
  createdAt: createdAt.toISOString(),
});
