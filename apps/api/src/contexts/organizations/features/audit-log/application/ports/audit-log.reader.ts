import type { Page } from "@/shared/http/page.js";
import type { PlatformEntry } from "../../domain/audit-log-entry.js";

/** Which entries somebody wants. */
export interface AuditLogFilter {
  /** One whole action, or only the thing before the dot. */
  readonly action?: string | undefined;
  readonly actorId?: string | undefined;
  /** The last ID of the page before. */
  readonly cursor?: string | undefined;
  readonly limit: number;
}

/** Reads the entries, the newest first. */
export abstract class AuditLogReader {
  /** Inside `runFor(organizationId, …)`: the entries of that organization. */
  abstract listOfOrganization(
    organizationId: string,
    filter: AuditLogFilter,
  ): Promise<Page<PlatformEntry>>;

  /** Inside `run`, which belongs to no organization: the entries of all of them and of the platform. */
  abstract listOfPlatform(
    filter: AuditLogFilter & { readonly organizationId?: string | undefined },
  ): Promise<Page<PlatformEntry>>;
}
