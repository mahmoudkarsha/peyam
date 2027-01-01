import { Migration } from "@mikro-orm/migrations";

/** Messages that wait to be sent, and the note which ones were received (ASYNC-MSG-03, ASYNC-MSG-04). */
export class Messages extends Migration {
  override up(): void {
    this.addSql(`
      create table outbox (
        id uuid constraint outbox_pkey primary key,
        kind text not null constraint outbox_kind_check check (kind in ('event', 'job')),
        type text not null,
        subject text not null,
        organization_id uuid,
        payload jsonb not null,
        created_at timestamptz not null,
        processed_at timestamptz,
        tries integer not null default 0,
        try_at timestamptz not null default now()
      );
      create index outbox_kind_created_at_id_idx on outbox (kind, created_at, id) where processed_at is null;
      -- Messages may wait for days. Looking for the due ones must not read all those that wait.
      create index outbox_kind_try_at_idx on outbox (kind, try_at) where processed_at is null;
      create index outbox_processed_at_idx on outbox (processed_at) where processed_at is not null;
      create table inbox (
        receiver text not null,
        message_id uuid not null,
        received_at timestamptz not null default now(),
        constraint inbox_pkey primary key (receiver, message_id)
      );
      create index inbox_received_at_idx on inbox (received_at);
    `);
  }
}
