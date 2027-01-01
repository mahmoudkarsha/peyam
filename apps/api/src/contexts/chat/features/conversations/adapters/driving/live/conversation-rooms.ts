import { Injectable, type OnModuleInit } from "@nestjs/common";
import { LiveConversations } from "@/shared/live/live-conversations.js";
import { ConversationAccess } from "../../../application/conversation-access.js";

/** Says for a new live connection of which conversations it hears. Later changes come from `ConversationNews`. */
@Injectable()
export class ConversationRooms implements OnModuleInit {
  constructor(
    private readonly rooms: LiveConversations,
    private readonly access: ConversationAccess,
  ) {}

  onModuleInit(): void {
    this.rooms.findWith(async ({ organizationId, userId }) =>
      this.access.idsOf(organizationId, userId),
    );
  }
}
