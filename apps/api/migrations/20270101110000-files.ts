import { Migration } from "@mikro-orm/migrations";

/** The uploaded files, and how much room each organization takes. */
export class Files extends Migration {
  override up(): void {
    this.files();
    this.pictures();
    this.storage();
    for (const table of [
      "files",
      "file_pictures",
      "content_removals",
      "storage_usages",
    ])
      this.addSql(`
        alter table chat.${table} enable row level security, force row level security;
        create policy organization on chat.${table}
          using (organization_id = current_setting('app.organization_id')::uuid);
      `);
  }

  private files(): void {
    this.addSql(`
      create table chat.files (
        id uuid constraint files_pkey primary key,
        organization_id uuid not null,
        uploaded_by uuid not null,
        purpose text not null constraint files_purpose_check
          check (purpose in ('MESSAGE', 'MEMBER_PICTURE', 'CONVERSATION_PICTURE')),
        status text not null default 'PENDING'
          constraint files_status_check check (status in ('PENDING', 'READY', 'REJECTED')),
        name text not null constraint files_name_check check (char_length(name) between 1 and 255),
        content_type text not null,
        size_bytes bigint not null constraint files_size_bytes_check check (size_bytes >= 0),
        stored_bytes bigint not null constraint files_stored_bytes_check check (stored_bytes >= 0),
        file_key text constraint files_file_key_key unique,
        upload_key text constraint files_upload_key_key unique,
        reject_reason text constraint files_reject_reason_check
          check (reject_reason in ('MISSING', 'WRONG_TYPE', 'UNREADABLE', 'VIRUS')),
        idempotency_key text,
        uploaded_at timestamptz,
        unused_since_at timestamptz,
        check_at timestamptz,
        check_attempts integer not null default 0,
        checking_until_at timestamptz,
        created_at timestamptz not null default now(),
        updated_at timestamptz not null default now(),
        constraint files_organization_id_id_key unique (organization_id, id),
        constraint files_organization_id_uploaded_by_idempotency_key_key unique (organization_id, uploaded_by, idempotency_key),
        constraint files_rejected_check check ((status = 'REJECTED') = (reject_reason is not null))
      );
      comment on column chat.files.stored_bytes is
        'What counts for the storage of the organization: all sizes of a photo together, and 0 for a rejected file';
      comment on column chat.files.upload_key is 'Where a direct upload arrives. Nobody gets a link to read from there';
      comment on column chat.files.uploaded_at is 'The content is all there, so it can be checked';
      comment on column chat.files.unused_since_at is 'Since when nothing uses a READY file. It is deleted after 24 hours';
      comment on column chat.files.checking_until_at is 'Somebody checks it at the moment, and nobody else before this time';
      create index files_check_at_idx on chat.files (organization_id, check_at) where status = 'PENDING';
      create index files_unused_since_at_idx on chat.files (organization_id, unused_since_at) where unused_since_at is not null;
      create index files_updated_at_idx on chat.files (organization_id, updated_at) where status = 'REJECTED';
    `);
  }

  private pictures(): void {
    this.addSql(`
      create table chat.file_pictures (
        id uuid constraint file_pictures_pkey primary key,
        organization_id uuid not null,
        file_id uuid not null,
        size text not null constraint file_pictures_size_check check (size in ('SMALL', 'MEDIUM', 'LARGE')),
        file_key text not null constraint file_pictures_file_key_key unique,
        size_bytes bigint not null constraint file_pictures_size_bytes_check check (size_bytes >= 0),
        created_at timestamptz not null default now(),
        updated_at timestamptz not null default now(),
        constraint file_pictures_organization_id_file_id_size_key unique (organization_id, file_id, size),
        constraint file_pictures_organization_id_file_id_fkey foreign key (organization_id, file_id)
          references chat.files (organization_id, id)
      );
    `);
  }

  private storage(): void {
    this.addSql(`
      create table chat.content_removals (
        id uuid constraint content_removals_pkey primary key,
        organization_id uuid not null,
        file_key text not null constraint content_removals_file_key_key unique,
        created_at timestamptz not null default now(),
        updated_at timestamptz not null default now()
      );
      comment on table chat.content_removals is 'What still has to be deleted from the storage: the rows are gone already';
      create index content_removals_created_at_idx on chat.content_removals (organization_id, created_at);

      create table chat.storage_usages (
        id uuid constraint storage_usages_pkey primary key,
        organization_id uuid not null constraint storage_usages_organization_id_key unique,
        file_bytes bigint not null default 0 constraint storage_usages_file_bytes_check check (file_bytes >= 0),
        recording_bytes bigint not null default 0 constraint storage_usages_recording_bytes_check check (recording_bytes >= 0),
        created_at timestamptz not null default now(),
        updated_at timestamptz not null default now()
      );
      comment on table chat.storage_usages is 'The sum of everything that an organization stored, changed together with each file';
    `);
  }
}
