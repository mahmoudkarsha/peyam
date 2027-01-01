import { Injectable } from "@nestjs/common";
import { People } from "@/contexts/organizations/index.js";
import type { Person } from "../../../../../shared/person.js";
import { CallPeople } from "../../../application/ports/call-people.js";

/** Asks the area `organizations`. */
@Injectable()
export class OrganizationCallPeople extends CallPeople {
  constructor(private readonly people: People) {
    super();
  }

  async of(
    organizationId: string,
    userIds: readonly string[],
  ): Promise<ReadonlyMap<string, Person>> {
    return this.people.of(organizationId, userIds);
  }
}
