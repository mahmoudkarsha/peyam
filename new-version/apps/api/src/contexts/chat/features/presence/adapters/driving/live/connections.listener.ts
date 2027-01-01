import { Injectable, type OnModuleInit } from "@nestjs/common";
import { ConnectionRegister } from "@/shared/live/connections/connection-register.js";
import { PresenceService } from "../../../application/presence.service.js";

/** Hears of the first and the last connection of a person. */
@Injectable()
export class ConnectionsListener implements OnModuleInit {
  constructor(
    private readonly register: ConnectionRegister,
    private readonly presences: PresenceService,
  ) {}

  onModuleInit(): void {
    this.register.whenChanged(async ({ organizationId, userId }) =>
      this.presences.tell(organizationId, userId),
    );
  }
}
