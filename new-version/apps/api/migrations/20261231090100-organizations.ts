import { Migration } from "@mikro-orm/migrations";

/**
 * The organizations: who pays for them, their members and invitations, and what is switched off (OPS-06, OPS-SWITCH-01). Sign-up is off
 * until a super admin switches it on.
 */
export class Organizations extends Migration {
  override up(): void {
    this.addSql(`
      create table customers (
        id uuid constraint customers_pkey primary key,
        name text not null,
        max_organizations integer not null default 1 constraint customers_max_organizations_check check (max_organizations >= 1),
        owner_user_id uuid constraint customers_owner_user_id_fkey references users (id) on delete set null,
        idempotency_key text constraint customers_idempotency_key_key unique,
        organization_count integer not null default 0
          constraint customers_organization_count_check check (organization_count between 0 and max_organizations),
        login_enabled boolean not null default true,
        registration_enabled boolean not null default true,
        created_at timestamptz not null default now(),
        updated_at timestamptz not null default now()
      );
      create index customers_created_at_id_idx on customers (created_at desc, id desc);
      create index customers_owner_user_id_idx on customers (owner_user_id);
      comment on column customers.owner_user_id is 'The person whom the customer was made for. Missing when their account is gone';
      -- One row: the switches for everybody.
      create table platform_settings (
        id boolean default true constraint platform_settings_pkey primary key constraint platform_settings_id_check check (id),
        login_enabled boolean not null default true,
        registration_enabled boolean not null default false,
        created_at timestamptz not null default now(),
        updated_at timestamptz not null default now()
      );
      insert into platform_settings default values;

      create table organizations (
        id uuid constraint organizations_pkey primary key,
        customer_id uuid not null constraint organizations_customer_id_fkey references customers (id),
        name text not null,
        slug text not null constraint organizations_slug_key unique,
        logo text,
        metadata text,
        idempotency_key text constraint organizations_idempotency_key_key unique,
        deleted_at timestamptz,
        created_at timestamptz not null default now(),
        updated_at timestamptz not null default now()
      );
      comment on column organizations.deleted_at is
        'Switched off since then: nobody gets in, and the rows wait for their removal. Missing for all others';
      create index organizations_customer_id_idx on organizations (customer_id);
      create index organizations_created_at_id_idx on organizations (created_at desc, id desc);
      create index organizations_deleted_at_idx on organizations (deleted_at) where deleted_at is not null;
      alter table sessions add constraint sessions_active_organization_id_fkey
        foreign key (active_organization_id) references organizations (id) on delete set null;
      create index sessions_active_organization_id_idx on sessions (active_organization_id);

      create table members (
        id uuid constraint members_pkey primary key,
        organization_id uuid not null constraint members_organization_id_fkey references organizations (id) on delete cascade,
        user_id uuid not null constraint members_user_id_fkey references users (id) on delete cascade,
        role text not null constraint members_role_check check (role in ('member', 'admin', 'owner')),
        created_at timestamptz not null default now(),
        updated_at timestamptz not null default now(),
        constraint members_organization_id_user_id_key unique (organization_id, user_id)
      );
      create index members_user_id_idx on members (user_id);
      create table invitations (
        id uuid constraint invitations_pkey primary key,
        organization_id uuid not null constraint invitations_organization_id_fkey references organizations (id) on delete cascade,
        inviter_id uuid not null constraint invitations_inviter_id_fkey references users (id) on delete cascade,
        email text not null,
        role text constraint invitations_role_check check (role in ('member', 'admin')),
        status text not null constraint invitations_status_check check (status in ('pending', 'accepted', 'rejected', 'canceled')),
        expires_at timestamptz not null,
        created_at timestamptz not null default now(),
        updated_at timestamptz not null default now()
      );
      create index invitations_organization_id_idx on invitations (organization_id);
      create index invitations_inviter_id_idx on invitations (inviter_id);
      create index invitations_email_idx on invitations (email);
    `);
    this.keepAnOwner();
  }

  /**
   * An organization that people can use keeps an owner. The login library only looks first and changes then, so two owners who leave at
   * the same moment would both get through. Checked at the end of the transaction, one after the other for each organization.
   */
  private keepAnOwner(): void {
    this.addSql(`
      create function members_keep_an_owner() returns trigger language plpgsql as $$
      begin
        perform 1 from organizations where id = old.organization_id and deleted_at is null for no key update;
        -- Deleted together with its members, or switched off.
        if not found then return null; end if;
        if not exists (select 1 from members where organization_id = old.organization_id and role = 'owner') then
          raise exception 'an organization needs an owner'
            using errcode = 'check_violation', constraint = 'members_owner_check';
        end if;
        return null;
      end $$;
      create constraint trigger members_owner_check after update or delete on members
        deferrable initially deferred for each row when (old.role = 'owner')
        execute function members_keep_an_owner();
    `);
  }
}
