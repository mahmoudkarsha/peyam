import { Injectable } from "@nestjs/common";
import { AuditLog } from "@/shared/audit/audit-log.js";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import type { Page } from "@/shared/http/page.js";
import type { ListQuery } from "./ports/customer.repository.js";
import {
  type OrganizationEntry,
  OrganizationListRepository,
  type OrganizationPerson,
} from "./ports/organization-list.repository.js";

/** The organizations of all customers, for the area `operations`: their names and people, never what they keep. */
@Injectable()
export class OrganizationsOfPlatform {
  constructor(
    private readonly organizations: OrganizationListRepository,
    private readonly audit: AuditLog,
    private readonly uow: UnitOfWork,
  ) {}

  async list(query: ListQuery): Promise<Page<OrganizationEntry>> {
    return this.uow.run(async () => this.organizations.list(query));
  }

  async find(id: string): Promise<OrganizationEntry | undefined> {
    return this.uow.run(async () => this.organizations.find(id));
  }

  /** Those who joined first come first. */
  async people(organizationId: string): Promise<readonly OrganizationPerson[]> {
    return this.uow.run(async () => this.organizations.people(organizationId));
  }

  /** How many are in use. */
  async count(): Promise<number> {
    return this.uow.run(async () => this.organizations.count());
  }

  /** A part of the IDs of those that are in use. An empty one is the end. */
  async idsInUse(after: string | undefined, limit: number): Promise<string[]> {
    return this.uow.run(async () => this.organizations.idsInUse(after, limit));
  }

  /**
   * Gives it another name, with an entry in its audit log. Of two at the same moment, one waits, so that each entry has the name before.
   *
   * @returns False when it isn't there.
   */
  async rename(id: string, name: string): Promise<boolean> {
    return this.uow.runFor(id, async () => {
      const before = await this.organizations.holdName(id);
      if (before === undefined) return false;
      if (before === name) return true;
      await this.organizations.rename(id, name);
      await this.audit.record({
        action: "organization.renamed",
        target: { type: "organization", id },
        metadata: { name },
        before: { name: before },
      });
      return true;
    });
  }
}
