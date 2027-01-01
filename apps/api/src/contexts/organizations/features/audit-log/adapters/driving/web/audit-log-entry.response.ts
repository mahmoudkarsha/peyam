import type { OrganizationEntry } from "../../../domain/audit-log-entry.js";

/** An entry, as the contract describes it. */
export type AuditLogEntryResponse = Omit<OrganizationEntry, "createdAt"> & {
  createdAt: string;
};

/** Field by field: what only the console knows stays out. */
export function toAuditLogEntryResponse(
  entry: OrganizationEntry,
): AuditLogEntryResponse {
  const { id, actorType, actorId, actorEmail, action } = entry;
  const { targetType, targetId, metadata, ip, createdAt } = entry;
  return {
    id,
    actorType,
    ...(actorId === undefined ? {} : { actorId }),
    ...(actorEmail === undefined ? {} : { actorEmail }),
    action,
    ...(targetType === undefined ? {} : { targetType }),
    ...(targetId === undefined ? {} : { targetId }),
    metadata,
    ...(ip === undefined ? {} : { ip }),
    createdAt: createdAt.toISOString(),
  };
}
