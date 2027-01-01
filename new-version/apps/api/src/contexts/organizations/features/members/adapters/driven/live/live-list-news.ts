import { Injectable } from "@nestjs/common";
import { LiveSender } from "@/shared/live/live-sender.js";
import { ListNews } from "../../../application/ports/list-news.js";

/** Says over the live connections only that a list changed: nothing about anybody. Who may read it asks the API. */
@Injectable()
export class LiveListNews extends ListNews {
  constructor(private readonly live: LiveSender) {
    super();
  }

  async changed(
    organizationId: string,
    userIds: readonly string[],
    list: "MEMBERS" | "INVITATIONS",
  ): Promise<void> {
    await this.live.toPeople(organizationId, userIds, {
      type: "MANAGED_LIST_CHANGED",
      body: { list },
    });
  }
}
