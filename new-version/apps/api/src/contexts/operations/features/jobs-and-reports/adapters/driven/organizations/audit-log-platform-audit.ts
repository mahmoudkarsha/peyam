import { Injectable } from "@nestjs/common";
import { AuditLogQueries } from "@/contexts/organizations/index.js";
import {
  type EntryFilter,
  PlatformAudit,
} from "../../../application/ports/platform-audit.js";

/** `organizations` reads the audit log, and hides what a super admin may not see. */
@Injectable()
export class AuditLogPlatformAudit extends PlatformAudit {
  constructor(private readonly queries: AuditLogQueries) {
    super();
  }

  async list(filter: EntryFilter) {
    return this.queries.listOfPlatform(filter);
  }
}
