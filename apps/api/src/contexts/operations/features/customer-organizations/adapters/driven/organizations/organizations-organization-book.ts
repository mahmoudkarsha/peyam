import { Injectable } from "@nestjs/common";
import {
  OrganizationsOfPlatform,
  OrganizationSuspensions,
} from "@/contexts/organizations/index.js";
import type { Page } from "@/shared/http/page.js";
import {
  type ListQuery,
  type MemberEntry,
  OrganizationBook,
  type OrganizationEntry,
  type Suspension,
} from "../../../application/ports/organization-book.js";

/** Asks the area `organizations`. */
@Injectable()
export class OrganizationsOrganizationBook extends OrganizationBook {
  constructor(
    private readonly organizations: OrganizationsOfPlatform,
    private readonly suspensions: OrganizationSuspensions,
  ) {
    super();
  }

  async list(query: ListQuery): Promise<Page<OrganizationEntry>> {
    return this.organizations.list(query);
  }

  async find(id: string): Promise<OrganizationEntry | undefined> {
    return this.organizations.find(id);
  }

  async members(organizationId: string): Promise<readonly MemberEntry[]> {
    return this.organizations.people(organizationId);
  }

  async count(): Promise<number> {
    return this.organizations.count();
  }

  async rename(organizationId: string, name: string): Promise<boolean> {
    return this.organizations.rename(organizationId, name);
  }

  async suspension(organizationId: string): Promise<Suspension> {
    return this.suspensions.get(organizationId);
  }

  async suspend(organizationId: string, reason: string): Promise<Suspension> {
    return this.suspensions.suspend(organizationId, reason);
  }

  async lift(organizationId: string): Promise<Suspension> {
    return this.suspensions.unsuspend(organizationId);
  }
}
