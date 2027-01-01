import { Injectable } from "@nestjs/common";
import type { MemberCaller } from "@/shared/authentication/caller.js";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { mapPage, type Page } from "@/shared/http/page.js";
import {
  asSeenByTheConsole,
  asSeenByTheOrganization,
  type OrganizationEntry,
  type PlatformEntry,
} from "../domain/audit-log-entry.js";
import {
  type AuditLogFilter,
  AuditLogReader,
} from "./ports/audit-log.reader.js";

/** Shows what was changed, by whom. */
@Injectable()
export class AuditLogQueries {
  constructor(
    private readonly reader: AuditLogReader,
    private readonly uow: UnitOfWork,
  ) {}

  /** One page of the caller's organization. */
  async list(
    { organizationId }: MemberCaller,
    filter: AuditLogFilter,
  ): Promise<Page<OrganizationEntry>> {
    return this.uow.runFor(organizationId, async () =>
      mapPage(
        await this.reader.listOfOrganization(organizationId, filter),
        asSeenByTheOrganization,
      ),
    );
  }

  /**
   * One page of all organizations and the platform itself, for the operations console. Whoever calls this has checked
   * that a super admin asks.
   *
   * @throws Error inside the transaction of an organization, which would see the others from then on.
   */
  async listOfPlatform(
    filter: AuditLogFilter & { readonly organizationId?: string | undefined },
  ): Promise<Page<PlatformEntry>> {
    if (this.uow.organizationId !== undefined)
      throw new Error("The list of the platform belongs to no organization");
    return this.uow.run(async () =>
      mapPage(await this.reader.listOfPlatform(filter), asSeenByTheConsole),
    );
  }
}
