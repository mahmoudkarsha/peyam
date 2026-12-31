import { Injectable, Logger } from "@nestjs/common";
import type { EventEmitter2 } from "@nestjs/event-emitter";
import type { UnitOfWork } from "@/shared/database/unit-of-work.js";
import type { Message } from "@/shared/messaging/message.js";
import type { Outbox } from "@/shared/messaging/outbox.js";
import { type DomainEvent, EventPublisher } from "./event-publisher.js";

/** The job that carries an event which must not get lost. */
export const PUBLISH_EVENT = "publish-event";

interface CarriedEvent {
  readonly event: string;
  readonly values: DomainEvent;
}

/** Tells events inside this app, under the name of their class (NEST-DDD-02b). */
@Injectable()
export class EmitterEventPublisher extends EventPublisher {
  private readonly logger = new Logger(EmitterEventPublisher.name);

  constructor(
    private readonly emitter: EventEmitter2,
    private readonly outbox: Outbox,
    private readonly uow: UnitOfWork,
  ) {
    super();
  }

  async publish(events: readonly DomainEvent[]): Promise<void> {
    await Promise.all(events.map(async (event) => this.tell(event)));
  }

  async publishReliably(events: readonly DomainEvent[]): Promise<void> {
    for (const event of events) {
      const { name } = event.constructor;
      const data: CarriedEvent = { event: name, values: event };
      // One after the other, so that they keep their order.
      // oxlint-disable-next-line no-await-in-loop
      await this.outbox.add({
        kind: "job",
        name: PUBLISH_EVENT,
        subject: name,
        data,
      });
    }
  }

  /** Does the job {@link PUBLISH_EVENT}. */
  async deliver({ data }: Message): Promise<void> {
    const { event, values } = data as CarriedEvent;
    await this.emitter.emitAsync(event, values);
  }

  private async tell(event: DomainEvent): Promise<void> {
    const { name } = event.constructor;
    try {
      // The change is saved already, so what a listener writes is a transaction of its own.
      await this.uow.outside(async () => this.emitter.emitAsync(name, event));
    } catch (error) {
      this.logger.error({ err: error, event: name }, "a listener failed");
    }
  }
}
