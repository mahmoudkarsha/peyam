import { Migration } from "@mikro-orm/migrations";

/** Whom members added to their contacts. */
export class Contacts extends Migration {
  /** No foreign key to `members`, as for the profiles: a contact ends with either of the two memberships. */
  override up(): void {
    this.addSql(`
      create table organizations.contacts (
        id uuid constraint contacts_pkey primary key,
        organization_id uuid not null,
        user_id uuid not null,
        contact_user_id uuid not null,
        created_at timestamptz not null default now(),
        updated_at timestamptz not null default now(),
        constraint contacts_organization_id_user_id_contact_user_id_key unique (organization_id, user_id, contact_user_id)
      );
      comment on column organizations.contacts.user_id is 'Whose contact it is. Nobody else sees it';
      create index contacts_organization_id_contact_user_id_idx on organizations.contacts (organization_id, contact_user_id);
      alter table organizations.contacts enable row level security, force row level security;
      create policy organization on organizations.contacts
        using (organization_id = current_setting('app.organization_id')::uuid);
    `);
  }
}
