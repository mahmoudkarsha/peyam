import { Migration } from "@mikro-orm/migrations";

/** The notes of an organization. */
export class Notes extends Migration {
  override up(): void {
    this.addSql(`
      create schema example;
      grant usage on schema example to peyam_app;
      alter default privileges in schema example grant select, insert, update, delete on tables to peyam_app;

      create table example.notes (
        id uuid constraint notes_pkey primary key,
        organization_id uuid not null,
        title text not null,
        status text not null constraint notes_status_check check (status in ('PRIVATE', 'SHARED')),
        reader_count integer not null default 0,
        idempotency_key text,
        version integer not null default 1,
        created_at timestamptz not null default now(),
        updated_at timestamptz not null default now(),
        constraint notes_organization_id_id_key unique (organization_id, id),
        constraint notes_organization_id_idempotency_key_key unique (organization_id, idempotency_key)
      );
      alter table example.notes enable row level security, force row level security;
      create policy organization on example.notes
        using (organization_id = current_setting('app.organization_id')::uuid);
    `);
  }
}
