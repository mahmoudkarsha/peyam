import { Call, type CallPerson, type CallState } from "../../../domain/call.js";

type Written<Row> = {
  [Key in keyof Row]: Row[Key] extends Date
    ? Date | string
    : Row[Key] extends Date | undefined
      ? Date | string | null
      : undefined extends Row[Key]
        ? Exclude<Row[Key], undefined> | null
        : Row[Key];
};

/** A row of `calls.calls`, with those of `calls.call_participants` as JSON. */
export type CallRow = Written<Omit<Required<CallState>, "people">> & {
  readonly people: readonly Written<Required<CallPerson>>[];
};

/** Reads a whole call. What follows is the condition. */
export const SELECT_CALLS = `select c.id, c.organization_id as "organizationId", c.conversation_id as "conversationId",
    c.conversation_type as "conversationType", c.route, c.status, c.video, c.recorded, c.started_by_user_id as "startedBy",
    c.started_at as "startedAt", c.answered_at as "answeredAt", c.ended_at as "endedAt",
    c.caller_connection as "callerConnection", c.callee_connection as "calleeConnection",
    c.screen_user_id as "screenSharedBy", c.screen_track as "screenTrack",
    (select coalesce(json_agg(json_build_object('userId', p.user_id, 'state', p.state, 'sessionId', p.session_id,
        'mediaConnection', p.media_connection, 'joinedAt', p.joined_at, 'connectedAt', p.connected_at, 'removedAt', p.removed_at)
        order by p.joined_at nulls last, p.user_id), '[]')
      from calls.call_participants p where p.organization_id = c.organization_id and p.call_id = c.id) as people
  from calls.calls c`;

const timeOf = (value: unknown): Date | undefined =>
  value === null || value === undefined ? undefined : new Date(value as string);

/** The row as the domain knows it. */
export function toCall(row: CallRow): Call {
  return Call.restore({
    ...row,
    startedAt: new Date(row.startedAt),
    answeredAt: timeOf(row.answeredAt),
    endedAt: timeOf(row.endedAt),
    callerConnection: row.callerConnection ?? undefined,
    calleeConnection: row.calleeConnection ?? undefined,
    screenSharedBy: row.screenSharedBy ?? undefined,
    screenTrack: row.screenTrack ?? undefined,
    people: row.people.map((person) => ({
      userId: person.userId,
      state: person.state,
      sessionId: person.sessionId ?? undefined,
      mediaConnection: person.mediaConnection ?? undefined,
      joinedAt: timeOf(person.joinedAt),
      connectedAt: timeOf(person.connectedAt),
      removedAt: timeOf(person.removedAt),
    })),
  });
}

const written = (time: Date | undefined): string | null =>
  time?.toISOString() ?? null;

/** The values of a row, in the order of {@link WRITE_CALL}. */
export function callValues(state: CallState): unknown[] {
  return [
    state.id,
    state.organizationId,
    state.conversationId,
    state.conversationType,
    state.route,
    state.status,
    state.video,
    state.recorded,
    state.startedBy,
    written(state.startedAt),
    written(state.answeredAt),
    written(state.endedAt),
    state.callerConnection ?? null,
    state.calleeConnection ?? null,
    state.screenSharedBy ?? null,
    state.screenTrack ?? null,
  ];
}

/** Makes a call, or writes what can change about it. */
export const WRITE_CALL = `insert into calls.calls (id, organization_id, conversation_id, conversation_type, route, status, video, recorded,
    started_by_user_id, started_at, answered_at, ended_at, caller_connection, callee_connection, screen_user_id, screen_track)
  values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)
  on conflict (id) do update set status = excluded.status, answered_at = excluded.answered_at, ended_at = excluded.ended_at,
    caller_connection = excluded.caller_connection, callee_connection = excluded.callee_connection,
    screen_user_id = excluded.screen_user_id, screen_track = excluded.screen_track, updated_at = now()`;

/** The values of a person, in the order of {@link WRITE_PERSON}. The first one is the ID of a new row. */
export function personValues(
  id: string,
  { id: callId, organizationId }: CallState,
  person: CallPerson,
): unknown[] {
  return [
    id,
    organizationId,
    callId,
    person.userId,
    person.state,
    person.sessionId ?? null,
    person.mediaConnection ?? null,
    written(person.joinedAt),
    written(person.connectedAt),
    written(person.removedAt),
  ];
}

/** Adds somebody to a call, or writes what they are in it now. */
export const WRITE_PERSON = `insert into calls.call_participants (id, organization_id, call_id, user_id, state, session_id, media_connection,
    joined_at, connected_at, removed_at)
  values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
  on conflict (organization_id, call_id, user_id) do update set state = excluded.state, session_id = excluded.session_id,
    media_connection = excluded.media_connection, joined_at = excluded.joined_at, connected_at = excluded.connected_at,
    removed_at = excluded.removed_at, updated_at = now()`;
