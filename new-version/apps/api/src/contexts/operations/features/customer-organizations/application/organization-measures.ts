import { Injectable } from "@nestjs/common";
import { OrganizationNotFoundError } from "../domain/customer-organization.errors.js";
import {
  OrganizationBook,
  type Suspension,
} from "./ports/organization-book.js";

/** What a super admin does to an organization. Each change writes its own entry of the audit log. */
@Injectable()
export class OrganizationMeasures {
  constructor(private readonly organizations: OrganizationBook) {}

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
