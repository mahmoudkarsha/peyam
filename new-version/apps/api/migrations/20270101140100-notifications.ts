import { Migration } from "@mikro-orm/migrations";

/** Where notifications go: one row for each browser and phone that somebody is logged in with. */
export class Notifications extends Migration {
  override up(): void {
    this.addSql(`
      create table chat.push_registrations (
        id uuid constraint push_registrations_pkey primary key,
        user_id uuid not null,
        session_id uuid not null,
        platform text not null constraint push_registrations_platform_check check (platform in ('WEB', 'ANDROID', 'IOS')),
        address text not null constraint push_registrations_address_check check (char_length(address) <= 4096),
        address_hash text not null constraint push_registrations_address_hash_key unique,
        public_key text,
        secret text,
        created_at timestamptz not null default now(),
        updated_at timestamptz not null default now(),
        constraint push_registrations_keys_check
          check ((platform = 'WEB') = (public_key is not null) and (platform = 'WEB') = (secret is not null))
      );
      comment on table chat.push_registrations is
        'Of a login and not of an organization: somebody who is in two gets the notifications of both on the same phone';
      comment on column chat.push_registrations.session_id is
        'The login that it belongs to. No foreign key leaves an area: nothing is sent without that login, and a job removes what is left';
      comment on column chat.push_registrations.address is
        'The endpoint of web push, or the token of Firebase. Without our own keys it is of no use to anybody. In no log and no job';
      comment on column chat.push_registrations.address_hash is 'SHA-256: an address is too long for an index';
      comment on column chat.push_registrations.public_key is 'p256dh of web push: what the browser can open';
      comment on column chat.push_registrations.secret is 'auth of web push';
      create index push_registrations_user_id_idx on chat.push_registrations (user_id);
      create index push_registrations_session_id_idx on chat.push_registrations (session_id);
    `);
  }
}
