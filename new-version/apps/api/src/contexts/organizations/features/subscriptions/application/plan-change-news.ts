import { Injectable } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { EventPublisher } from "@/shared/events/event-publisher.js";
import { PlanAllowsLess } from "../../../shared/integration-events.js";
import { SubscriptionRepository } from "./ports/subscription.repository.js";

/** Tells each organization of a customer that its plan allows less than before. */
@Injectable()
export class PlanChangeNews {
  constructor(
    private readonly subscriptions: SubscriptionRepository,
    private readonly events: EventPublisher,
    private readonly uow: UnitOfWork,
  ) {}

  /** Each organization is a transaction of its own. Telling one twice does no harm. */
  async tell(customerId: string): Promise<void> {
    const ids = await this.uow.run(async () =>
      this.subscriptions.organizationIds(customerId),
    );
    for (const id of ids)
      // oxlint-disable-next-line no-await-in-loop
      await this.uow.runFor(id, async () =>
        this.events.publishReliably([
          new PlanAllowsLess(id, new Date().toISOString()),
        ]),
      );
  }
}
