import { Injectable } from "@nestjs/common";
import { People } from "@/contexts/organizations/index.js";
import { GroupMakers } from "../../../application/ports/group-makers.js";

/** Asks the area `organizations`. */
@Injectable()
export class AreaGroupMakers extends GroupMakers {
  constructor(private readonly people: People) {
    super();
  }

  async includes(organizationId: string, userId: string): Promise<boolean> {
    return this.people.mayMakeGroups(organizationId, userId);
  }
}
