import type { MemberCaller } from "@/shared/authentication/caller.js";
import type { AddedMember, AddedRole } from "../../domain/added-member.js";

/** Somebody to add, and what the organization keeps of them. */
export interface PersonToAdd {
  readonly userId: string;
  readonly role: AddedRole;
  readonly handle?: string | undefined;
  readonly createsGroups?: boolean | undefined;
  readonly idempotencyKey?: string | undefined;
}

/** The people of an organization. The area `organizations` keeps them, and its rules. */
export abstract class OrganizationPeople {
  /** One change of the members, while nobody else changes them. In a transaction for the organization. */
  abstract change<Result>(
    organizationId: string,
    work: () => Promise<Result>,
  ): Promise<Result>;
  /** @throws ForbiddenError when the caller may not add somebody with this role: only owners add owners. */
  abstract refuseRole(caller: MemberCaller, role: AddedRole): Promise<void>;
  abstract addedWith(
    organizationId: string,
    idempotencyKey: string,
  ): Promise<AddedMember | undefined>;
  /** @throws DomainError with `MEMBER_EXISTS`, or `ACCOUNT_IN_OTHER_CUSTOMER` */
  abstract refuseNewcomer(organizationId: string, email: string): Promise<void>;
  /** @throws DomainError with `MEMBER_HANDLE_TAKEN` */
  abstract add(
    organizationId: string,
    person: PersonToAdd,
  ): Promise<AddedMember>;
}
