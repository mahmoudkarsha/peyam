import type { Page } from "@/shared/http/page.js";

/** One entry of the whole platform, as a super admin sees it. */
export interface ConsoleEntry {
  readonly id: string;
  readonly organizationId?: string;
  readonly actorType: "USER" | "SYSTEM";
  readonly actorId?: string;
  readonly actorEmail?: string;
  readonly action: string;
  readonly targetType?: string;
  readonly targetId?: string;
  /** Empty for what wasn't done in the operations console. */
  readonly metadata: Readonly<Record<string, unknown>>;
  readonly ip?: string;
  readonly createdAt: Date;
  readonly inConsole: boolean;
}

/** Which entries somebody wants. */
export interface EntryFilter {
  readonly organizationId?: string | undefined;
  readonly action?: string | undefined;
  readonly actorId?: string | undefined;
  readonly cursor?: string | undefined;
  readonly limit: number;
}

/** The audit log of all organizations. */
export abstract class PlatformAudit {
  /** The newest first. */
  abstract list(filter: EntryFilter): Promise<Page<ConsoleEntry>>;
}
