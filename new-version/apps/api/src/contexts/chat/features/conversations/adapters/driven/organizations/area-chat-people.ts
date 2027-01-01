import { Injectable } from "@nestjs/common";
import { People } from "@/contexts/organizations/index.js";
import type { PeopleById } from "../../../../../shared/person.js";
import { ChatPeople } from "../../../application/ports/chat-people.js";

/** Asks the area `organizations`. */
@Injectable()
export class AreaChatPeople extends ChatPeople {
  constructor(private readonly people: People) {
    super();
  }

  async of(
    organizationId: string,
    userIds: readonly string[],
  ): Promise<PeopleById> {
    return this.people.of(organizationId, userIds);
  }

  async membersAmong(
    organizationId: string,
    userIds: readonly string[],
  ): Promise<string[]> {
    return this.people.membersAmong(organizationId, userIds);
  }

  async createsGroups(
    organizationId: string,
    userId: string,
  ): Promise<boolean> {
    return this.people.createsGroups(organizationId, userId);
  }
}
