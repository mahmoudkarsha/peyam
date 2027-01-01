import { Injectable } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { ListNews } from "./ports/list-news.js";
import { MemberRepository } from "./ports/member.repository.js";

/** Tells the owners and admins of an organization, and nobody else, that one of their lists changed. */
@Injectable()
export class ManagerNews {
  constructor(
    private readonly members: MemberRepository,
    private readonly news: ListNews,
    private readonly uow: UnitOfWork,
  ) {}

  async tell(
    organizationId: string,
    list: "MEMBERS" | "INVITATIONS",
  ): Promise<void> {
    // The change was saved long ago, and nothing is sent from inside a transaction.
    await this.uow.outside(async () => {
      const userIds = await this.uow.runFor(organizationId, async () =>
        this.members.managerIds(organizationId),
      );
      await this.news.changed(organizationId, userIds, list);
    });
  }
}
