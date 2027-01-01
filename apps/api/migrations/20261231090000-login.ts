import { Migration } from "@mikro-orm/migrations";

/** The tables of Better Auth: people, sessions, and the plugins for administrators and a second factor (AUTHN-IN-03). */
export class Login extends Migration {
  override up(): void {
    this.addSql(`
      create table users (
        id uuid constraint users_pkey primary key,
        name text not null,
        email text not null constraint users_email_key unique,
        email_verified boolean not null,
        image text,
        role text,
        banned boolean,
        ban_reason text,
        ban_expires_at timestamptz,
        two_factor_enabled boolean,
        must_change_password boolean not null default false,
        locale text not null default 'en' constraint users_locale_check check (locale in ('ku', 'ar', 'tr', 'en')),
        first_login_at timestamptz,
        created_at timestamptz not null default now(),
        updated_at timestamptz not null default now()
      );
      comment on column users.locale is 'The language of their emails and apps';
      comment on column users.first_login_at is 'Missing for an account that nobody has used yet';
      -- The lists of people begin with the newest.
      create index users_created_at_id_idx on users (created_at desc, id desc);
      create table sessions (
        id uuid constraint sessions_pkey primary key,
        user_id uuid not null constraint sessions_user_id_fkey references users (id) on delete cascade,
        token text not null constraint sessions_token_key unique,
        expires_at timestamptz not null,
        ip_address text,
        user_agent text,
        impersonated_by text,
        active_organization_id uuid,
        created_at timestamptz not null default now(),
        updated_at timestamptz not null
      );
      create index sessions_user_id_idx on sessions (user_id);
      create table accounts (
        id uuid constraint accounts_pkey primary key,
        user_id uuid not null constraint accounts_user_id_fkey references users (id) on delete cascade,
        account_id text not null,
        provider_id text not null,
        access_token text,
        refresh_token text,
        id_token text,
        access_token_expires_at timestamptz,
        refresh_token_expires_at timestamptz,
        scope text,
        password text,
        created_at timestamptz not null default now(),
        updated_at timestamptz not null
      );
      create index accounts_user_id_idx on accounts (user_id);
      create table verifications (
        id uuid constraint verifications_pkey primary key,
        identifier text not null,
        value text not null,
        expires_at timestamptz not null,
        created_at timestamptz not null default now(),
        updated_at timestamptz not null default now()
      );
      create index verifications_identifier_idx on verifications (identifier);
      create table two_factors (
        id uuid constraint two_factors_pkey primary key,
        user_id uuid not null constraint two_factors_user_id_fkey references users (id) on delete cascade,
        secret text not null,
        backup_codes text not null,
        verified boolean,
        failed_verification_count integer not null default 0,
        lock_ends_at timestamptz,
        created_at timestamptz not null default now(),
        updated_at timestamptz not null default now()
      );
      create index two_factors_user_id_idx on two_factors (user_id);
    `);
  }
}
