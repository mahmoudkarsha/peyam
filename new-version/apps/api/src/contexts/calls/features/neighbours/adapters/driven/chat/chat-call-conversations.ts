import { Injectable } from "@nestjs/common";
import { ConversationAccess } from "@/contexts/chat/index.js";
import { People } from "@/contexts/organizations/index.js";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import {
  type CallConversation,
  CallConversations,
} from "../../../application/ports/call-conversations.js";

/** Asks the area `chat` who is in a conversation. */
@Injectable()
export class ChatCallConversations extends CallConversations {
  constructor(
    private readonly access: ConversationAccess,
    private readonly people: People,
    private readonly uow: UnitOfWork,
  ) {
    super();
  }

  async find(
    organizationId: string,
    conversationId: string,
    userId: string,
  ): Promise<CallConversation | undefined> {
    const found = await this.get(organizationId, conversationId);
    return found?.memberIds.includes(userId) === true ? found : undefined;
  }

  async get(
    organizationId: string,
    conversationId: string,
  ): Promise<CallConversation | undefined> {
    return this.uow.runFor(organizationId, async () => {
      const place = await this.access.placeOf(conversationId);
      if (place === undefined) return undefined;
      const members = await this.access.members(conversationId);
      const ids = members.map(({ userId }) => userId);
      return {
        id: conversationId,
        type: place.type,
        name: place.name,
        // A direct conversation stays when one of the two leaves the organization, and nobody can call them any more.
        memberIds:
          place.type === "DIRECT"
            ? await this.people.membersAmong(organizationId, ids)
            : ids,
        adminIds: members
          .filter(({ role }) => role === "ADMIN")
          .map(({ userId }) => userId),
      };
    });
  }
}
