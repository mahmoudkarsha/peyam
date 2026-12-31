/** One change, as it is read. Writing is `shared/audit`: there is nothing to change here, so it is no aggregate. */
export interface AuditLogEntry {
  readonly id: string;
  readonly actorType: "USER" | "SYSTEM";
  readonly actorId?: string;
  /** As it is now. Missing for jobs, and after the account was deleted. */
  readonly actorEmail?: string;
  readonly action: string;
  readonly targetType?: string;
  readonly targetId?: string;
  readonly metadata: Readonly<Record<string, unknown>>;
  readonly ip?: string;
  readonly createdAt: Date;
}

/** An entry in the list of the whole platform. */
export interface PlatformEntry extends AuditLogEntry {
  /** Missing for an entry of the platform itself. */
  readonly organizationId?: string;
  /** Whether it was made in the operations console. */
  readonly inConsole: boolean;
}

/**
 * The entry as a super admin sees it: what a customer's entry says in detail is the customer's own, so only the entries of the
 * operations console keep their details (OPS-03).
 */
export function asSeenByTheConsole(entry: PlatformEntry): PlatformEntry {
  return entry.inConsole ? entry : { ...entry, metadata: {} };
}
