import { Injectable } from "@nestjs/common";
import { Outbox } from "@/shared/messaging/outbox.js";
import {
  ClosingNews,
  TELL_ORGANIZATION_CLOSED,
} from "../../../application/ports/closing-news.js";

/** One job for each, because an event belongs to the organization of its transaction. */
@Injectable()
export class OutboxClosingNews extends ClosingNews {
  constructor(private readonly outbox: Outbox) {
    super();
  }

  async customerClosed(organizationIds: readonly string[]): Promise<void> {
    for (const id of organizationIds)
      // oxlint-disable-next-line no-await-in-loop -- one transaction has one connection
      await this.outbox.add({
        kind: "job",
        name: TELL_ORGANIZATION_CLOSED,
        subject: id,
        data: {},
      });
  }
}
