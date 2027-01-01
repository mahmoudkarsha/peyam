import { Global, Module, type OnModuleInit } from "@nestjs/common";
import { EventEmitter2, EventEmitterModule } from "@nestjs/event-emitter";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { Jobs } from "@/shared/jobs/jobs.js";
import { Outbox } from "@/shared/messaging/outbox.js";
import {
  EmitterEventPublisher,
  PUBLISH_EVENT,
} from "./emitter-event-publisher.js";
import { EventPublisher } from "./event-publisher.js";

/** Lets every feature tell what happened, and hear it from others. */
@Global()
@Module({
  imports: [
    // Many features clean up when a person leaves: more than the 10 at which a leak is suspected.
    EventEmitterModule.forRoot({ maxListeners: 50 }),
  ],
  providers: [
    {
      provide: EmitterEventPublisher,
      inject: [EventEmitter2, Outbox, UnitOfWork],
      useFactory: (emitter: EventEmitter2, outbox: Outbox, uow: UnitOfWork) =>
        new EmitterEventPublisher(emitter, outbox, uow),
    },
    { provide: EventPublisher, useExisting: EmitterEventPublisher },
  ],
  exports: [EventPublisher],
})
export class EventsModule implements OnModuleInit {
  constructor(
    private readonly jobs: Jobs,
    private readonly publisher: EmitterEventPublisher,
  ) {}

  onModuleInit(): void {
    this.jobs.receive(PUBLISH_EVENT, async (message) =>
      this.publisher.deliver(message),
    );
  }
}
