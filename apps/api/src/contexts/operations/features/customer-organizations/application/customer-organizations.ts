import { Injectable } from "@nestjs/common";
import { mapPage, type Page } from "@/shared/http/page.js";
import { ConsoleLog } from "../../../shared/console-log.js";
import { OrganizationNotFoundError } from "../domain/customer-organization.errors.js";
import {
  type ListQuery,
  type MemberEntry,
  OrganizationBook,
  type OrganizationEntry,
  type Suspension,
} from "./ports/organization-book.js";

/** A line of the list. */
export type OrganizationLine = OrganizationEntry &
  Pick<Suspension, "suspendedAt">;

/** All that the page of one organization shows. */
export interface OrganizationDetails {
  readonly organization: OrganizationEntry;
  readonly members: readonly MemberEntry[];
  readonly suspension: Suspension;
}

/** Looking at the organizations of all customers: who is in them and whether they may be used, never what they keep. */
@Injectable()
export class CustomerOrganizations {
  constructor(
    private readonly organizations: OrganizationBook,
    private readonly log: ConsoleLog,
  ) {}

  async list(query: ListQuery): Promise<Page<OrganizationLine>> {
    const page = await this.organizations.list(query);
    const lines: OrganizationLine[] = [];
    for (const entry of page.items) {
      // One organization is one transaction, so one after the other.
      // oxlint-disable-next-line no-await-in-loop
      const { suspendedAt } = await this.organizations.suspension(entry.id);
      lines.push({ ...entry, suspendedAt });
    }
    return mapPage({ ...page, items: lines }, (line) => line);
  }

  /**
   * Reading is written down too (OPS-05), once an hour for each super admin and organization. Before the answer: without the entry there is
   * no answer.
   *
   * @throws OrganizationNotFoundError
   */
  async get(actorId: string, id: string): Promise<OrganizationDetails> {
    const organization = await this.organizations.find(id);
    if (organization === undefined) throw new OrganizationNotFoundError();
    await this.log.visit(`organization:${actorId}:${id}`, {
      action: "organization.viewed",
      target: { type: "organization", id },
    });
    return {
      organization,
      members: await this.organizations.members(id),
      suspension: await this.organizations.suspension(id),
    };
  }
}
