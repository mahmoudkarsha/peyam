import { Migration } from "@mikro-orm/migrations";

/**
 * What the area `organizations` keeps itself: which organizations are suspended, and what was deleted. No foreign keys to
 * `organizations`: the rows outlive it until the deletion of its data removes them.
 */
export class OrganizationStandings extends Migration {
  override up(): void {
    this.addSql(`
      create table organizations.organization_standings (
        id uuid constraint organization_standings_pkey primary key,
        organization_id uuid not null constraint organization_standings_organization_id_key unique,
        suspended_at timestamptz,
        suspended_reason text
          constraint organization_standings_suspended_reason_check check (char_length(suspended_reason) <= 1000),
        version integer not null default 1,
        created_at timestamptz not null default now(),
        updated_at timestamptz not null default now(),
        constraint organization_standings_suspension_check check ((suspended_at is null) = (suspended_reason is null))
      );
      -- Only the rows of the organization that is working. Without one, the query fails.
      alter table organizations.organization_standings enable row level security, force row level security;
      create policy organization on organizations.organization_standings
        using (organization_id = current_setting('app.organization_id')::uuid);

      -- Read before an organization is chosen, and it may not exist any more: so it has no row-level security, and holds only IDs, times
      -- and the last error.
      create table organizations.deletions (
        id uuid constraint deletions_pkey primary key,
        organization_id uuid not null,
        requested_at timestamptz not null,
        completed_at timestamptz,
        last_error text constraint deletions_last_error_check check (char_length(last_error) <= 1000),
        claim_expires_at timestamptz,
        created_at timestamptz not null default now(),
        updated_at timestamptz not null default now()
      );
      comment on column organizations.deletions.claim_expires_at is 'Until then, one worker is removing the data';
      create index deletions_requested_at_idx on organizations.deletions (requested_at) where completed_at is null;
      create index deletions_organization_id_idx on organizations.deletions (organization_id) where completed_at is null;
    `);
  }
}
