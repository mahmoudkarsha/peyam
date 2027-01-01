import { Migration } from "@mikro-orm/migrations";

/** What an organization keeps of its members, what its owners decide for everybody, and the links of invitations. */
export class Memberships extends Migration {
  override up(): void {
    this.addSql(`
      alter table invitations
        add column token_hash text constraint invitations_token_hash_key unique,
        add column locale text not null default 'en' constraint invitations_locale_check check (locale in ('ku', 'ar', 'tr', 'en')),
        add column idempotency_key text,
        add constraint invitations_organization_id_idempotency_key_key unique (organization_id, idempotency_key);
      comment on column invitations.token_hash is
        'Of the secret in the link. It can be missing only because the login library, whose table it is, never fills it';
    `);
    this.memberProfiles();
    this.organizationSettings();
  }

  /** No foreign key to `members`: that one is in another schema, and the app removes both together. */
  private memberProfiles(): void {
    this.addSql(`
      create table organizations.member_profiles (
        id uuid constraint member_profiles_pkey primary key,
        organization_id uuid not null,
        user_id uuid not null,
        handle text not null constraint member_profiles_handle_check check (char_length(handle) between 2 and 32),
        handle_key text not null,
        bio text constraint member_profiles_bio_check check (char_length(bio) <= 280),
        creates_groups boolean not null default false,
        recording_confirmed_at timestamptz(3),
        idempotency_key text,
        created_at timestamptz not null default now(),
        updated_at timestamptz not null default now(),
        constraint member_profiles_organization_id_user_id_key unique (organization_id, user_id),
        constraint member_profiles_organization_id_handle_key_key unique (organization_id, handle_key),
        constraint member_profiles_organization_id_idempotency_key_key unique (organization_id, idempotency_key)
      );
      comment on column organizations.member_profiles.handle_key is
        'The handle in small letters: upper and lower case count as the same';
      comment on column organizations.member_profiles.recording_confirmed_at is
        'The newest change of the recording that this person has confirmed: recording_changed_at of the settings';
      comment on column organizations.member_profiles.idempotency_key is
        'Of the request that added this person with a temporary password. It counts for 24 hours';
      alter table organizations.member_profiles enable row level security, force row level security;
      create policy organization on organizations.member_profiles
        using (organization_id = current_setting('app.organization_id')::uuid);
    `);
  }

  private organizationSettings(): void {
    this.addSql(`
      create table organizations.organization_settings (
        id uuid constraint organization_settings_pkey primary key,
        organization_id uuid not null constraint organization_settings_organization_id_key unique,
        single_device boolean not null default false,
        max_upload_size_bytes bigint not null default 104857600
          constraint organization_settings_max_upload_size_bytes_check check (max_upload_size_bytes between 1048576 and 2147483648),
        calls_enabled boolean not null default true,
        video_enabled boolean not null default true,
        group_calls_enabled boolean not null default true,
        screen_sharing_enabled boolean not null default true,
        max_call_participants integer not null default 50
          constraint organization_settings_max_call_participants_check check (max_call_participants between 2 and 200),
        recording_enabled boolean not null default false,
        recording_changed_at timestamptz(3),
        recording_retention_days integer
          constraint organization_settings_recording_retention_days_check check (recording_retention_days between 1 and 3650),
        created_at timestamptz not null default now(),
        updated_at timestamptz not null default now(),
        constraint organization_settings_recording_check check (not recording_enabled or recording_changed_at is not null)
      );
      comment on column organizations.organization_settings.recording_retention_days is 'Missing: recordings are kept for ever';
      alter table organizations.organization_settings enable row level security, force row level security;
      create policy organization on organizations.organization_settings
        using (organization_id = current_setting('app.organization_id')::uuid);
    `);
  }
}
