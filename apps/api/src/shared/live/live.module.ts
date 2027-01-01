import { Global, Module } from "@nestjs/common";
import { ConnectionCheck } from "./connections/connection-check.js";
import { ConnectionRegister } from "./connections/connection-register.js";
import { LiveConnections } from "./connections/live-connections.js";
import { LiveConversations } from "./live-conversations.js";
import { LiveSender, RelayLiveSender } from "./live-sender.js";
import { LiveTimes } from "./live-times.js";
import { LiveLimits } from "./messages/live-limits.js";
import { LiveMessages } from "./messages/live-messages.js";
import { LiveRelay } from "./relay/live-relay.js";
import { LiveAdmission } from "./server/live-admission.js";
import { LiveClock } from "./server/live-clock.js";
import { LiveServer } from "./server/live-server.js";
import { LoginChangesListener } from "./server/login-changes.listener.js";
import { LiveTicketController } from "./tickets/live-ticket.controller.js";
import { LiveTicketService } from "./tickets/live-ticket.service.js";
import { LiveTickets } from "./tickets/live-tickets.js";

/** The live connection (ADR 0004). Features use only what it exports. */
@Global()
@Module({
  controllers: [LiveTicketController],
  providers: [
    LiveTimes,
    LiveRelay,
    LiveTickets,
    LiveTicketService,
    ConnectionCheck,
    ConnectionRegister,
    LiveConnections,
    LiveConversations,
    LiveLimits,
    LiveMessages,
    LiveAdmission,
    LiveServer,
    LiveClock,
    LoginChangesListener,
    { provide: LiveSender, useClass: RelayLiveSender },
  ],
  exports: [
    LiveSender,
    LiveMessages,
    LiveLimits,
    LiveConversations,
    LiveConnections,
    ConnectionRegister,
    ConnectionCheck,
  ],
})
export class LiveModule {}
