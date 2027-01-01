import { Injectable, type OnModuleInit } from "@nestjs/common";
import { DataOwners, ownerOfTables } from "@/contexts/organizations/index.js";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { PresenceService } from "./features/presence/index.js";

/** Says how the data of a deleted organization is removed (TENANT-07b). */
@Injectable()
export class ChatDataOwner implements OnModuleInit {
  constructor(
    private readonly owners: DataOwners,
    private readonly uow: UnitOfWork,
    private readonly presences: PresenceService,
  ) {}

  onModuleInit(): void {
    this.owners.add(
      ownerOfTables(this.uow, {
        name: "chat",
        // In small steps: a conversation takes its messages with it, and can have very many.
        tables: [
          "chat.messages",
          "chat.conversation_removals",
          "chat.conversation_members",
          "chat.conversations",
        ],
      }),
    );
    this.owners.add({
      name: "chat.presence",
      purge: async (organizationId) => {
        const hadSome = await this.presences.forget(organizationId);
        return { removed: hadSome ? 1 : 0, waiting: false };
      },
    });
  }
}
