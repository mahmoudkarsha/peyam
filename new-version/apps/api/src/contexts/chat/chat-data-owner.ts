import { Injectable, type OnModuleInit } from "@nestjs/common";
import { DataOwners } from "@/contexts/organizations/index.js";
import { PresenceService } from "./features/presence/index.js";

/** Says how the data of a deleted organization is removed (TENANT-07b). */
@Injectable()
export class ChatDataOwner implements OnModuleInit {
  constructor(
    private readonly owners: DataOwners,
    private readonly presences: PresenceService,
  ) {}

  onModuleInit(): void {
    this.owners.add({
      name: "chat",
      purge: async (organizationId) => {
        const hadSome = await this.presences.forget(organizationId);
        return { removed: hadSome ? 1 : 0, waiting: false };
      },
    });
  }
}
