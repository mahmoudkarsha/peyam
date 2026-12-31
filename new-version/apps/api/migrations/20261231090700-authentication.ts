import { Migration } from "@mikro-orm/migrations";

/**
 * What the area `authentication` keeps itself: the invitations of super admins to create an account, whose address only an admin vouches
 * for, and who was erased.
 */
export class Authentication extends Migration {
  override up(): void {
    this.addSql(`
      -- They belong to no organization.
      create table authentication.account_invitations (
        id uuid constraint account_invitations_pkey primary key,
        email text not null,
        locale text not null constraint account_invitations_locale_check check (locale in ('ku', 'ar', 'tr', 'en')),
        token_hash text not null constraint account_invitations_token_hash_key unique,
        invited_by uuid constraint account_invitations_invited_by_fkey references users (id) on delete set null,
        expires_at timestamptz not null,
        accepted_at timestamptz,
        accepted_user_id uuid constraint account_invitations_accepted_user_id_fkey references users (id) on delete set null,
        revoked_at timestamptz,
        idempotency_key text constraint account_invitations_idempotency_key_key unique,
        created_at timestamptz not null default now(),
        updated_at timestamptz not null default now()
      );
      create index account_invitations_email_idx on authentication.account_invitations (email);
      create index account_invitations_invited_by_idx on authentication.account_invitations (invited_by);
      create index account_invitations_accepted_user_id_idx on authentication.account_invitations (accepted_user_id);

      -- Accounts that an admin or a super admin made for somebody. Nobody has proven yet that the address is theirs.
      create table authentication.vouched_accounts (
        id uuid constraint vouched_accounts_pkey primary key,
        user_id uuid not null constraint vouched_accounts_user_id_key unique
          constraint vouched_accounts_user_id_fkey references users (id) on delete cascade,
        vouched_by_id uuid constraint vouched_accounts_vouched_by_id_fkey references organizations (id) on delete set null,
        created_at timestamptz not null default now(),
        updated_at timestamptz not null default now()
      );
      comment on column authentication.vouched_accounts.vouched_by_id is
        'The organization that the account was made for. Missing when that is gone';
      create index vouched_accounts_vouched_by_id_idx on authentication.vouched_accounts (vouched_by_id);

      -- Who was deleted because they asked for it (SEC-PII-05e): only the ID and the date. After a backup was restored, they are deleted
      -- again. No foreign key: the account is gone.
      create table authentication.erasures (
        -- The ID of the account.
        id uuid constraint erasures_pkey primary key,
        erased_at timestamptz not null default now(),
        created_at timestamptz not null default now(),
        updated_at timestamptz not null default now()
      );
    `);
  }
}
