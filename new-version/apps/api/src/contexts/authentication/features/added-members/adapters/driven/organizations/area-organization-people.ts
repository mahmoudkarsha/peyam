import { Injectable } from "@nestjs/common";
import { Memberships } from "@/contexts/organizations/index.js";
import type { MemberCaller } from "@/shared/authentication/caller.js";
import {
  OrganizationPeople,
  type PersonToAdd,
} from "../../../application/ports/organization-people.js";
import type { AddedMember, AddedRole } from "../../../domain/added-member.js";

/** Asks the area `organizations`. */
@Injectable()
export class AreaOrganizationPeople extends OrganizationPeople {
  constructor(private readonly memberships: Memberships) {
    super();
  }

  async change<Result>(
    organizationId: string,
    work: () => Promise<Result>,
  ): Promise<Result> {
    return this.memberships.change(organizationId, work);
  }

  async refuseRole(caller: MemberCaller, role: AddedRole): Promise<void> {
    await this.memberships.refuseRole(caller, role);
  }

  async addedWith(
    organizationId: string,
    idempotencyKey: string,
  ): Promise<AddedMember | undefined> {
    return this.memberships.joinedWith(organizationId, idempotencyKey);
  }

  async refuseNewcomer(organizationId: string, email: string): Promise<void> {
    await this.memberships.refuseNewcomer(organizationId, email);
  }

  async add(
    organizationId: string,
    { userId, role, ...profile }: PersonToAdd,
  ): Promise<AddedMember> {
    return this.memberships.join({ organizationId, userId, role }, profile);
  }
}
