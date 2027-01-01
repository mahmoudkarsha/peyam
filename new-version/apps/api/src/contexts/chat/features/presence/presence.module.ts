import { Module } from "@nestjs/common";
import { RegisterPresenceBoard } from "./adapters/driven/live/register-presence-board.js";
import { DbOrganizationMembers } from "./adapters/driven/persistence/db-organization-members.js";
import { ConnectionsListener } from "./adapters/driving/live/connections.listener.js";
import { PresenceController } from "./adapters/driving/web/presence.controller.js";
import { OrganizationMembers } from "./application/ports/organization-members.js";
import { PresenceBoard } from "./application/ports/presence-board.js";
import { PresenceService } from "./application/presence.service.js";

/** Binds the ports of presence to their adapters. */
@Module({
  controllers: [PresenceController],
  providers: [
    PresenceService,
    { provide: PresenceBoard, useClass: RegisterPresenceBoard },
    { provide: OrganizationMembers, useClass: DbOrganizationMembers },
    ConnectionsListener,
  ],
  exports: [PresenceService],
})
export class PresenceModule {}
