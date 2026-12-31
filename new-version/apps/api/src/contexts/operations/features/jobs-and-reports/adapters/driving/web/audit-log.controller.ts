import { Controller, Get, Query } from "@nestjs/common";
import { Needs } from "@/shared/authorization/authorization.guard.js";
import { mapPage } from "@/shared/http/page.js";
import { PlatformAudit } from "../../../application/ports/platform-audit.js";
import { AuditLogRequest } from "./report.requests.js";
import { toEntryResponse } from "./report.responses.js";

/** `/v1/operations/audit-log-entries`: what happened on the whole platform, only for super admins. */
@Controller("v1/operations/audit-log-entries")
export class PlatformAuditLogController {
  constructor(private readonly audit: PlatformAudit) {}

  @Needs("platformAuditLog:read")
  @Get()
  async list(@Query() query: AuditLogRequest) {
    const { organizationId, action, actorId, limit, cursor } = query;
    const filter = { organizationId, action, actorId, limit, cursor };
    return mapPage(await this.audit.list(filter), toEntryResponse);
  }
}
