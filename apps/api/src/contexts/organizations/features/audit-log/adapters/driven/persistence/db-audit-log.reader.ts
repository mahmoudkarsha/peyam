import { Injectable } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { type Page, pageOf } from "@/shared/http/page.js";
import {
  type AuditLogFilter,
  AuditLogReader,
} from "../../../application/ports/audit-log.reader.js";
import type { PlatformEntry } from "../../../domain/audit-log-entry.js";
import { type AuditLogRow, toEntry } from "./audit-log-row.mapper.js";

/**
 * `starts_with` and not `like`: nothing in what a caller sends is a wildcard. An organization can't ask what one person of the platform did:
 * it doesn't hear who that was.
 */
const LIST = `
  select a.id, a.organization_id, a.actor_type, a.actor_id, u.email, a.action, a.about_type, a.about_id,
         a.after, a.ip, a.in_console, a.at
    from audit_log a
    left join users u on u.id = case when a.actor_type = 'USER' and a.actor_id ~ '^[0-9a-f-]{36}$'
                                     then a.actor_id::uuid end
   where ($1::uuid is null or a.organization_id = $1)
     and ($2::text is null or a.action = $2 or starts_with(a.action, $2 || '.'))
     and ($3::text is null or a.actor_id = $3 and ($6 or not a.in_console))
     and ($4::uuid is null or a.id < $4)
   order by a.id desc
   limit $5`;

/** Reads `audit_log`. Row-level security shows an organization only its own entries. */
@Injectable()
export class DbAuditLogReader extends AuditLogReader {
  constructor(private readonly uow: UnitOfWork) {
    super();
  }

  async listOfOrganization(
    organizationId: string,
    filter: AuditLogFilter,
  ): Promise<Page<PlatformEntry>> {
    return this.find(organizationId, filter, false);
  }

  async listOfPlatform({
    organizationId,
    ...filter
  }: AuditLogFilter & {
    readonly organizationId?: string | undefined;
  }): Promise<Page<PlatformEntry>> {
    // Until the transaction ends (the policy of the table).
    await this.uow.query(
      "select set_config('app.reads_whole_audit_log', 'on', true)",
    );
    return this.find(organizationId, filter, true);
  }

  private async find(
    organizationId: string | undefined,
    { action, actorId, cursor, limit }: AuditLogFilter,
    knowsThePlatform: boolean,
  ): Promise<Page<PlatformEntry>> {
    const rows = await this.uow.query<AuditLogRow>(LIST, [
      organizationId ?? null,
      action ?? null,
      actorId ?? null,
      cursor ?? null,
      limit + 1,
      knowsThePlatform,
    ]);
    return pageOf(rows.map(toEntry), limit);
  }
}
