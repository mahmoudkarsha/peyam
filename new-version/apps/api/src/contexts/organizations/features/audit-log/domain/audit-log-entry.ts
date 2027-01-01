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

/** Things inside an organization that the platform doesn't even get an ID of (ADR 0006). */
const OF_MEMBERS_ONLY: ReadonlySet<string | undefined> = new Set([
  "conversation",
]);

/**
 * The entry as a super admin sees it: what a customer's entry says in detail is the customer's own, so only the entries of the
 * operations console keep their details (OPS-03). Which conversation it was isn't said either.
 */
export function asSeenByTheConsole(entry: PlatformEntry): PlatformEntry {
  if (entry.inConsole) return entry;
  const { targetId, ...rest } = entry;
  const isHidden =
    targetId === undefined || OF_MEMBERS_ONLY.has(entry.targetType);
  return { ...rest, ...(isHidden ? {} : { targetId }), metadata: {} };
}
