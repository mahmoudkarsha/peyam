import { Migration } from "@mikro-orm/migrations";

/** Calls that go on, who is in them, their recordings and who opened those (docs/architecture.md, "Data model"). */
export class Calls extends Migration {
  override up(): void {
    this.addSql(`
      create table calls.calls (
        id uuid constraint calls_pkey primary key,
        organization_id uuid not null,
        conversation_id uuid not null,
        conversation_type text not null constraint calls_conversation_type_check check (conversation_type in ('DIRECT', 'GROUP')),
        route text not null constraint calls_route_check check (route in ('DIRECT', 'MEDIA_SERVER')),
        status text not null constraint calls_status_check check (status in ('PREPARED', 'RINGING', 'ONGOING', 'ENDED')),
        video boolean not null,
        recorded boolean not null,
        started_by_user_id uuid not null,
        started_at timestamptz(3) not null,
        answered_at timestamptz(3),
        ended_at timestamptz(3),
        caller_connection text,
        callee_connection text,
        screen_user_id uuid,
        screen_track text,
        watch_round integer not null default 0,
        created_at timestamptz not null default now(),
        updated_at timestamptz not null default now(),
        constraint calls_organization_id_id_key unique (organization_id, id),
        constraint calls_ended_at_check check ((status = 'ENDED') = (ended_at is not null)),
        constraint calls_recorded_route_check check (not recorded or route = 'MEDIA_SERVER')
      );
      comment on column calls.calls.caller_connection is 'The live connection that carries a direct call';
      comment on column calls.calls.watch_round is 'How often the job looked at it: a job that comes twice finds another number';
      create unique index calls_organization_id_conversation_id_key on calls.calls (organization_id, conversation_id)
        where status <> 'ENDED';
      create index calls_organization_id_ended_at_idx on calls.calls (organization_id, ended_at);
      alter table calls.calls enable row level security, force row level security;
      create policy organization on calls.calls
        using (organization_id = current_setting('app.organization_id')::uuid);

      create table calls.call_participants (
        id uuid constraint call_participants_pkey primary key,
        organization_id uuid not null,
        call_id uuid not null,
        user_id uuid not null,
        state text not null constraint call_participants_state_check check (state in ('RINGING', 'JOINED', 'LEFT')),
        session_id uuid,
        media_connection text,
        joined_at timestamptz(3),
        connected_at timestamptz(3),
        removed_at timestamptz(3),
        created_at timestamptz not null default now(),
        updated_at timestamptz not null default now(),
        constraint call_participants_organization_id_call_id_user_id_key unique (organization_id, call_id, user_id),
        constraint call_participants_organization_id_call_id_fkey foreign key (organization_id, call_id)
          references calls.calls (organization_id, id) on delete cascade
      );
      comment on column calls.call_participants.media_connection is 'Which of their connections to the media server counts';
      create unique index call_participants_user_id_key on calls.call_participants (user_id) where state = 'JOINED';
      comment on index calls.call_participants_user_id_key is 'A person is in one call, over all their organizations';
      alter table calls.call_participants enable row level security, force row level security;
      create policy organization on calls.call_participants
        using (organization_id = current_setting('app.organization_id')::uuid);

      create table calls.media_server_events (
        id uuid constraint media_server_events_pkey primary key,
        organization_id uuid not null,
        event_key text not null,
        created_at timestamptz not null default now(),
        updated_at timestamptz not null default now(),
        constraint media_server_events_organization_id_event_key_key unique (organization_id, event_key)
      );
      comment on table calls.media_server_events is 'Which events were worked on, for a day: the media server sends one again when it got no answer';
      alter table calls.media_server_events enable row level security, force row level security;
      create policy organization on calls.media_server_events
        using (organization_id = current_setting('app.organization_id')::uuid);

      create table calls.recordings (
        id uuid constraint recordings_pkey primary key,
        organization_id uuid not null,
        call_id uuid not null,
        conversation_id uuid not null,
        conversation_type text not null constraint recordings_conversation_type_check check (conversation_type in ('DIRECT', 'GROUP')),
        conversation_name text,
        video boolean not null,
        started_by_user_id uuid not null,
        participant_user_ids uuid[] not null,
        status text not null constraint recordings_status_check check (status in ('RECORDING', 'READY', 'FAILED')),
        recorder_reference text,
        began_at timestamptz(3),
        storage_key text not null constraint recordings_storage_key_check check (storage_key like 'recordings/%'),
        content_type text,
        size_bytes bigint,
        duration_seconds integer,
        started_at timestamptz(3) not null,
        ended_at timestamptz(3),
        deleted_at timestamptz(3),
        created_at timestamptz not null default now(),
        updated_at timestamptz not null default now(),
        constraint recordings_organization_id_call_id_key unique (organization_id, call_id),
        constraint recordings_ready_check check (status <> 'READY' or (size_bytes > 0 and ended_at is not null))
      );
      comment on table calls.recordings is 'Only owners of the organization see them, and nobody of the platform (ADR 0006)';
      comment on column calls.recordings.began_at is 'When the recorder really began. started_at is the time of the call';
      comment on column calls.recordings.deleted_at is 'Nobody sees it any more. The row goes when the file is gone';
      create index recordings_organization_id_started_at_id_idx on calls.recordings (organization_id, started_at, id);
      alter table calls.recordings enable row level security, force row level security;
      create policy organization on calls.recordings
        using (organization_id = current_setting('app.organization_id')::uuid);

      create table calls.recording_accesses (
        id uuid constraint recording_accesses_pkey primary key,
        organization_id uuid not null,
        recording_id uuid not null,
        user_id uuid not null,
        action text not null constraint recording_accesses_action_check check (action in ('PLAY', 'DOWNLOAD', 'DELETE')),
        created_at timestamptz(3) not null default now(),
        updated_at timestamptz not null default now()
      );
      comment on column calls.recording_accesses.recording_id is 'Without a foreign key: the list stays when the recording is deleted';
      create index recording_accesses_organization_id_created_at_id_idx on calls.recording_accesses (organization_id, created_at, id);
      create index recording_accesses_organization_id_recording_id_created_at_idx
        on calls.recording_accesses (organization_id, recording_id, created_at);
      alter table calls.recording_accesses enable row level security, force row level security;
      create policy organization on calls.recording_accesses
        using (organization_id = current_setting('app.organization_id')::uuid);
    `);
  }
}
