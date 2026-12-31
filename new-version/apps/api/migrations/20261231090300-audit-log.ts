import { Migration } from "@mikro-orm/migrations";

/**
 * Who changed what (OPS-05, OPS-06). An organization reads only its own entries. Those of the platform are read only by a transaction that
 * says `set_config('app.reads_whole_audit_log', 'on', true)`, which only the operations console does. No foreign keys: entries outlive
 * what they are about. Jobs have IDs that are no UUIDs.
 */
export class AuditLog extends Migration {
  override up(): void {
    this.addSql(`
      create table audit_log (
        id uuid constraint audit_log_pkey primary key,
        at timestamptz not null default now(),
        organization_id uuid,
        actor_type text not null constraint audit_log_actor_type_check check (actor_type in ('USER', 'SYSTEM')),
        actor_id text,
        action text not null
          constraint audit_log_action_check check (action ~ '^[a-z]+(-[a-z]+)*\\.[a-z]+(-[a-z]+)*$'),
        about_type text constraint audit_log_about_type_check check (about_type ~ '^[a-z]+(-[a-z]+)*$'),
        about_id text,
        before jsonb,
        after jsonb,
        ip text,
        in_console boolean not null default false
      );
      create index audit_log_organization_id_id_idx on audit_log (organization_id, id);
      create index audit_log_actor_id_idx on audit_log (actor_id);

      -- What was written stays as it was (OPS-05b).
      revoke update, delete on audit_log from peyam_app;
      alter table audit_log enable row level security, force row level security;
      create policy audit_log_read on audit_log for select using (
        case when current_setting('app.reads_whole_audit_log', true) = 'on' then true
          else organization_id = current_setting('app.organization_id')::uuid end);
      create policy audit_log_write on audit_log for insert with check (
        case when organization_id is null then true
          else organization_id = current_setting('app.organization_id')::uuid end);
    `);
  }
}
