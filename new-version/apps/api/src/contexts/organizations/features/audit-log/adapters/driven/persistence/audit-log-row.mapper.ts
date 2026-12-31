import type { PlatformEntry } from "../../../domain/audit-log-entry.js";

/** A row of `audit_log` with the email address of its actor. */
export interface AuditLogRow {
  id: string;
  organization_id: string | null;
  actor_type: PlatformEntry["actorType"];
  actor_id: string | null;
  email: string | null;
  action: string;
  about_type: string | null;
  about_id: string | null;
  after: Record<string, unknown> | null;
  ip: string | null;
  in_console: boolean;
  at: Date | string;
}

/** What isn't there is left out. */
export function toEntry(row: AuditLogRow): PlatformEntry {
  const optional = {
    organizationId: row.organization_id,
    actorId: row.actor_id,
    actorEmail: row.email,
    targetType: row.about_type,
    targetId: row.about_id,
    ip: row.ip,
  };
  return {
    ...(Object.fromEntries(
      Object.entries(optional).filter(([, value]) => value !== null),
    ) as Partial<Record<keyof typeof optional, string>>),
    id: row.id,
    actorType: row.actor_type,
    action: row.action,
    metadata: row.after ?? {},
    inConsole: row.in_console,
    createdAt: new Date(row.at),
  };
}
