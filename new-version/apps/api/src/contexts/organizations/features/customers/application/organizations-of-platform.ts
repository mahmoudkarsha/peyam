import { Injectable } from "@nestjs/common";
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
}
