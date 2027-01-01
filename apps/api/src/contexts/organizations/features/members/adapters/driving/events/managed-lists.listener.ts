import { Injectable } from "@nestjs/common";
import { ListensTo } from "@/shared/events/listens-to.js";
import {
  ManagedListChanged,
  MemberLeft,
  MemberRoleChanged,
} from "../../../../../shared/integration-events.js";
import { ManagerNews } from "../../../application/manager-news.js";

/** The pages of the administration load their lists again. */
@Injectable()
export class ManagedListsListener {
  constructor(private readonly managers: ManagerNews) {}

  @ListensTo(ManagedListChanged)
  async changed({ organizationId, list }: ManagedListChanged): Promise<void> {
    await this.managers.tell(organizationId, list);
  }

  @ListensTo(MemberLeft)
  async memberLeft({ organizationId }: MemberLeft): Promise<void> {
    await this.managers.tell(organizationId, "MEMBERS");
  }

  @ListensTo(MemberRoleChanged)
  async roleChanged({ organizationId }: MemberRoleChanged): Promise<void> {
    await this.managers.tell(organizationId, "MEMBERS");
  }
}
