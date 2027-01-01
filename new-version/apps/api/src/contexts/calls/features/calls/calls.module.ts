import { Module } from "@nestjs/common";
import { MediaServerModule } from "../media-server/index.js";
import { NeighboursModule } from "../neighbours/index.js";
import { RecordingsModule } from "../recordings/index.js";
import { RedisCallMemory } from "./adapters/driven/memory/redis-call-memory.js";
import { DbCallRepository } from "./adapters/driven/persistence/db-call.repository.js";
import { DbSeenEvents } from "./adapters/driven/persistence/db-seen-events.js";
import { CoturnRelay } from "./adapters/driven/relay/coturn-relay.js";
import { CallLeaversListener } from "./adapters/driving/events/call-leavers.listener.js";
import { CallHandler } from "./adapters/driving/live/call.handler.js";
import { CallConsumer } from "./adapters/driving/messaging/call.consumer.js";
import { CallSchedules } from "./adapters/driving/schedules/call-schedules.js";
import { CallController } from "./adapters/driving/web/call.controller.js";
import { MediaServerEventController } from "./adapters/driving/web/media-server-event.controller.js";
import { CallAccess } from "./application/call-access.js";
import { CallAftermath } from "./application/call-aftermath.js";
import { CallAnnouncer } from "./application/call-announcer.js";
import { CallChanges } from "./application/call-changes.js";
import { CallClock } from "./application/call-clock.service.js";
import { CallLeavers } from "./application/call-leavers.service.js";
import { CallModeration } from "./application/call-moderation.service.js";
import { CallParticipation } from "./application/call-participation.service.js";
import { CallReader } from "./application/call-reader.service.js";
import { CallSignals } from "./application/call-signals.service.js";
import { CallStarter } from "./application/call-starter.service.js";
import { CallViews } from "./application/call-views.js";
import { CallWatch } from "./application/call-watch.service.js";
import { MediaServerEvents } from "./application/media-server-events.service.js";
import { CallMemory } from "./application/ports/call-memory.js";
import { CallRepository } from "./application/ports/call.repository.js";
import { Relay } from "./application/ports/relay.js";
import { SeenEvents } from "./application/ports/seen-events.js";
import { RelayCredentialsService } from "./application/relay-credentials.service.js";

/** Binds every port to its adapter (DES-HEX-02c). */
@Module({
  imports: [NeighboursModule, MediaServerModule, RecordingsModule],
  controllers: [CallController, MediaServerEventController],
  providers: [
    CallAccess,
    CallAftermath,
    CallAnnouncer,
    CallChanges,
    CallClock,
    CallLeavers,
    CallModeration,
    CallParticipation,
    CallReader,
    CallSignals,
    CallStarter,
    CallViews,
    CallWatch,
    MediaServerEvents,
    RelayCredentialsService,
    CallConsumer,
    CallHandler,
    CallLeaversListener,
    CallSchedules,
    { provide: CallRepository, useClass: DbCallRepository },
    { provide: SeenEvents, useClass: DbSeenEvents },
    { provide: CallMemory, useClass: RedisCallMemory },
    { provide: Relay, useClass: CoturnRelay },
  ],
})
export class CallsModule {}
