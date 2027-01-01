import { Migration } from "@mikro-orm/migrations";

/**
 * Conversations, who is in them and what they write (docs/architecture.md, "Data model").
 *
 * `change_xid` is the transaction that changed a row last. With it, `listChanges` finds exactly what wasn't there yet when somebody asked
 * before, also what was being stored at that moment: a time can't say that.
 */
export class Conversations extends Migration {
  override up(): void {
    this.addSql(`
      create table chat.conversations (
        id uuid constraint conversations_pkey primary key,
        organization_id uuid not null,
        type text not null constraint conversations_type_check check (type in ('DIRECT', 'GROUP', 'CHANNEL')),
        name text constraint conversations_name_check check (char_length(name) between 1 and 80),
        picture_file_id uuid,
        created_by_user_id uuid not null,
        direct_key text,
        member_count integer not null default 0,
        last_number integer not null default 0,
        newest_member_number integer not null default 0,
        last_activity_at timestamptz(3) not null default now(),
        idempotency_key text,
        change_xid xid8 not null default pg_current_xact_id(),
        deleted_at timestamptz(3),
        created_at timestamptz(3) not null default now(),
        updated_at timestamptz(3) not null default now(),
        constraint conversations_organization_id_id_key unique (organization_id, id),
        constraint conversations_organization_id_direct_key_key unique (organization_id, direct_key),
        constraint conversations_organization_id_created_by_idempotency_key_key
          unique (organization_id, created_by_user_id, idempotency_key),
        constraint conversations_type_direct_key_check check ((type = 'DIRECT') = (direct_key is not null)),
        constraint conversations_type_name_check check ((type = 'DIRECT') = (name is null))
      );
      comment on column chat.conversations.direct_key is 'The IDs of the two people, so that they have one conversation';
      comment on column chat.conversations.newest_member_number is 'The highest joined_number of its members: who reads everything after it';
      create index conversations_organization_id_picture_file_id_idx on chat.conversations (organization_id, picture_file_id)
        where picture_file_id is not null;
      alter table chat.conversations enable row level security, force row level security;
      create policy organization on chat.conversations
        using (organization_id = current_setting('app.organization_id')::uuid);

      create table chat.conversation_members (
        id uuid constraint conversation_members_pkey primary key,
        organization_id uuid not null,
        conversation_id uuid not null,
        user_id uuid not null,
        role text not null constraint conversation_members_role_check check (role in ('ADMIN', 'MEMBER')),
        joined_number integer not null default 0,
        delivered_number integer not null default 0,
        read_number integer not null default 0,
        joined_at timestamptz(3) not null default now(),
        change_xid xid8 not null default pg_current_xact_id(),
        created_at timestamptz not null default now(),
        updated_at timestamptz not null default now(),
        constraint conversation_members_organization_id_conversation_id_user_key unique (organization_id, conversation_id, user_id),
        constraint conversation_members_numbers_check check (read_number >= joined_number and delivered_number >= read_number),
        constraint conversation_members_organization_id_conversation_id_fkey foreign key (organization_id, conversation_id)
          references chat.conversations (organization_id, id) on delete cascade
      );
      comment on column chat.conversation_members.joined_number is 'The number of the newest message when they joined: they see what comes after it';
      create index conversation_members_organization_id_user_id_idx on chat.conversation_members (organization_id, user_id);
      create index conversation_members_organization_id_conversation_id_change_idx
        on chat.conversation_members (organization_id, conversation_id, change_xid);
      alter table chat.conversation_members enable row level security, force row level security;
      create policy organization on chat.conversation_members
        using (organization_id = current_setting('app.organization_id')::uuid);

      create table chat.conversation_removals (
        id uuid constraint conversation_removals_pkey primary key,
        organization_id uuid not null,
        user_id uuid not null,
        conversation_id uuid not null,
        change_xid xid8 not null default pg_current_xact_id(),
        created_at timestamptz not null default now(),
        updated_at timestamptz not null default now(),
        constraint conversation_removals_organization_id_user_id_conversation_key unique (organization_id, user_id, conversation_id)
      );
      comment on table chat.conversation_removals is 'Who is no longer in which conversation, for a week: an app that was away removes it';
      create index conversation_removals_organization_id_created_at_idx on chat.conversation_removals (organization_id, created_at);
      alter table chat.conversation_removals enable row level security, force row level security;
      create policy organization on chat.conversation_removals
        using (organization_id = current_setting('app.organization_id')::uuid);

      create table chat.messages (
        id uuid constraint messages_pkey primary key,
        organization_id uuid not null,
        conversation_id uuid not null,
        number integer not null constraint messages_number_check check (number > 0),
        client_message_id uuid not null,
        sender_user_id uuid not null,
        type text not null constraint messages_type_check
          check (type in ('TEXT', 'FILE', 'IMAGE', 'AUDIO', 'VOICE', 'VIDEO', 'LIKE', 'CALL')),
        text text constraint messages_text_check check (char_length(text) between 1 and 10000),
        file_id uuid,
        file_name text,
        file_content_type text,
        file_size_bytes bigint,
        call_id uuid,
        call_video boolean,
        call_outcome text constraint messages_call_outcome_check check (call_outcome in ('COMPLETED', 'MISSED')),
        call_duration_seconds integer,
        call_recorded boolean,
        reply_to_number integer,
        edited_at timestamptz(3),
        deleted_at timestamptz(3),
        change_xid xid8 not null default pg_current_xact_id(),
        created_at timestamptz(3) not null default now(),
        updated_at timestamptz(3) not null default now(),
        constraint messages_organization_id_conversation_id_number_key unique (organization_id, conversation_id, number),
        constraint messages_organization_id_client_message_id_key unique (organization_id, client_message_id),
        constraint messages_organization_id_call_id_key unique (organization_id, call_id),
        constraint messages_deleted_at_check check (deleted_at is null or (text is null and file_id is null and reply_to_number is null)),
        constraint messages_organization_id_conversation_id_fkey foreign key (organization_id, conversation_id)
          references chat.conversations (organization_id, id) on delete cascade
      );
      comment on column chat.messages.reply_to_number is 'The message of the same conversation that this one answers';
      create index messages_organization_id_conversation_id_change_xid_idx on chat.messages (organization_id, conversation_id, change_xid);
      create index messages_organization_id_file_id_idx on chat.messages (organization_id, file_id) where file_id is not null;
      alter table chat.messages enable row level security, force row level security;
      create policy organization on chat.messages
        using (organization_id = current_setting('app.organization_id')::uuid);
    `);
  }
}
