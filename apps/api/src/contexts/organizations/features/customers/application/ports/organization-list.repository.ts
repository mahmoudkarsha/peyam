import type { Page } from "@/shared/http/page.js";
import type { MemberRole } from "../../../../shared/member-role.js";
import type {
  CustomerOrganizationEntry,
  ListQuery,
} from "./customer.repository.js";

/** An organization as the platform knows it: never anything that is in it. */
export interface OrganizationEntry extends CustomerOrganizationEntry {
  readonly customerId: string;
  readonly createdAt: Date;
}

/** A member, with what support needs to reach them. */
export interface OrganizationPerson {
  readonly userId: string;
  readonly name: string;
  readonly email: string;
  readonly role: MemberRole;
  /** From the whole platform. */
  readonly banned: boolean;
  readonly createdAt: Date;
}

/** The organizations of all customers, also deleted ones whose data isn't removed yet. Every call is inside a transaction. */
export abstract class OrganizationListRepository {
  /** The newest first. The search is for a part of the name or slug. */
  abstract list(query: ListQuery): Promise<Page<OrganizationEntry>>;
  abstract find(id: string): Promise<OrganizationEntry | undefined>;
  /** The oldest first. */
  abstract people(organizationId: string): Promise<OrganizationPerson[]>;
  /** Without the deleted ones. */
  abstract count(): Promise<number>;
  /** The IDs of those that are counted, in their order. */
  abstract idsInUse(
    after: string | undefined,
    limit: number,
  ): Promise<string[]>;
  /** Its name now. Nobody else changes it until the transaction ends. Undefined when it isn't there. */
  abstract holdName(id: string): Promise<string | undefined>;
  abstract rename(id: string, name: string): Promise<void>;
}
