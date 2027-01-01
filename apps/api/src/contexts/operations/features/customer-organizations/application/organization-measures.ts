import { Injectable } from "@nestjs/common";
import { OrganizationNotFoundError } from "../domain/customer-organization.errors.js";
import type { OrganizationLine } from "./customer-organizations.js";
import {
  OrganizationBook,
  type Suspension,
} from "./ports/organization-book.js";

/** What a super admin does to an organization. Each change writes its own entry of the audit log. */
@Injectable()
export class OrganizationMeasures {
  constructor(private readonly organizations: OrganizationBook) {}

  /** @throws OrganizationNotFoundError */
  async rename(id: string, name: string): Promise<OrganizationLine> {
    if (!(await this.organizations.rename(id, name)))
      throw new OrganizationNotFoundError();
    const organization = await this.organizations.find(id);
    if (organization === undefined) throw new OrganizationNotFoundError();
    const { suspendedAt } = await this.organizations.suspension(id);
    return { ...organization, suspendedAt };
  }

  /** @throws OrganizationNotFoundError */
  async suspend(id: string, reason: string): Promise<Suspension> {
    await this.requireThere(id);
    return this.organizations.suspend(id, reason);
  }

  /** @throws OrganizationNotFoundError */
  async lift(id: string): Promise<Suspension> {
    await this.requireThere(id);
    return this.organizations.lift(id);
  }

  private async requireThere(id: string): Promise<void> {
    if ((await this.organizations.find(id)) === undefined)
      throw new OrganizationNotFoundError();
  }
}
