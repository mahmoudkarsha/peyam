import { Migration } from "@mikro-orm/migrations";

/**
 * What super admins set in the operations console. Without a row, a limit has its default, and there is no mail server.
 */
export class OperatorSettings extends Migration {
  override up(): void {
    this.addSql(`
      -- One row for each limit that was changed, with the name that the contract gives it.
      create table platform_limits (
        id uuid constraint platform_limits_pkey primary key,
        name text not null constraint platform_limits_name_key unique,
        value jsonb not null constraint platform_limits_value_check check (jsonb_typeof(value) = 'number'),
        created_at timestamptz not null default now(),
        updated_at timestamptz not null default now()
      );
      -- At most one row.
      create table mail_settings (
        id uuid constraint mail_settings_pkey primary key,
        host text not null,
        port integer not null constraint mail_settings_port_check check (port between 1 and 65535),
        username text,
        password_ciphertext text,
        sender text not null,
        created_at timestamptz not null default now(),
        updated_at timestamptz not null default now(),
        constraint mail_settings_password_check check ((username is null) = (password_ciphertext is null))
      );
      create unique index mail_settings_one_row_key on mail_settings ((true));
    `);
  }
}
