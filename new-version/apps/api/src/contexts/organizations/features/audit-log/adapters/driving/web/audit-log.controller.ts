import { Controller, Get, Query } from "@nestjs/common";
import type { MemberCaller } from "@/shared/authentication/caller.js";
import { CurrentMember } from "@/shared/authentication/current-caller.js";
import { Needs } from "@/shared/authorization/authorization.guard.js";
import { mapPage, type Page } from "@/shared/http/page.js";
import { AuditLogQueries } from "../../../application/audit-log-queries.service.js";
import {
  type AuditLogEntryResponse,
  toAuditLogEntryResponse,
} from "./audit-log-entry.response.js";
import { ListAuditLogEntriesRequest } from "./list-audit-log-entries.request.js";

/** `/v1/audit-log-entries`. */
@Controller("v1/audit-log-entries")
export class AuditLogController {
  constructor(private readonly queries: AuditLogQueries) {}

  /** Lists the organization's audit log, the newest first. */
  @Needs("auditLog:read")
  @Get()
  async list(
    @CurrentMember() caller: MemberCaller,
    @Query() query: ListAuditLogEntriesRequest,
  ): Promise<Page<AuditLogEntryResponse>> {
    return mapPage(
      await this.queries.list(caller, query),
      toAuditLogEntryResponse,
    );
  }
}
