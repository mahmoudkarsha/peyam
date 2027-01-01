import { Injectable } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import {
  type MessageResponse,
  peopleIn,
  toMessageResponse,
} from "../../../shared/message.js";
import {
  ChatPeople,
  ConversationAccess,
  type ConversationMemberResponse,
  type ConversationType,
  toMemberResponse,
} from "../../conversations/index.js";
import { ExportedRows } from "./ports/exported-rows.js";

/** A conversation in an export, as the contract describes it. */
export interface ExportedConversation {
  id: string;
  type: ConversationType;
  name?: string;
  createdByUserId: string;
  members: ConversationMemberResponse[];
  createdAt: string;
}

/** Everything of the chat of one organization, in parts, for the export of an owner. Whoever calls it checks who may. */
@Injectable()
export class ChatExport {
  constructor(
    private readonly rows: ExportedRows,
    private readonly access: ConversationAccess,
    private readonly people: ChatPeople,
    private readonly uow: UnitOfWork,
  ) {}

  /** @param after - The ID of the last one before. An empty part is the end. */
  async conversations(
    organizationId: string,
    limit: number,
    after?: string,
  ): Promise<ExportedConversation[]> {
    return this.uow.runFor(organizationId, async () => {
      const found = await this.rows.conversations(after, limit);
      const members = await this.access.membersOfAll(found.map(({ id }) => id));
      const people = await this.people.of(
        organizationId,
        [...members.values()].flat().map(({ userId }) => userId),
      );
      return found.map(({ memberCount, createdAt, ...conversation }) => ({
        ...conversation,
        members: (members.get(conversation.id) ?? []).map((member) =>
          toMemberResponse(member, memberCount, people),
        ),
        createdAt: createdAt.toISOString(),
      }));
    });
  }

  /** In the order in which they were written. Quotes are whole: an owner exports everything. */
  async messages(
    organizationId: string,
    limit: number,
    after?: string,
  ): Promise<MessageResponse[]> {
    return this.uow.runFor(organizationId, async () => {
      const found = await this.rows.messages(after, limit);
      const people = await this.people.of(
        organizationId,
        found.flatMap(peopleIn),
      );
      return found.map((message) => toMessageResponse(message, 0, people));
    });
  }
}
