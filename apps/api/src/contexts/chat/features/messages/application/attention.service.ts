import { Injectable } from "@nestjs/common";
import type { MemberCaller } from "@/shared/authentication/caller.js";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { ChatLive } from "../../../shared/chat-live.js";
import { type Person, personIn } from "../../../shared/person.js";
import { ChatPeople, ConversationAccess } from "../../conversations/index.js";

/**
 * What lasts only for a moment: somebody writes, or asks for attention. Nothing is stored, and who is offline hears nothing. It comes only over
 * the live connection, which also counts how often.
 */
@Injectable()
export class AttentionService {
  constructor(
    private readonly access: ConversationAccess,
    private readonly people: ChatPeople,
    private readonly live: ChatLive,
    private readonly uow: UnitOfWork,
  ) {}

  /**
   * The others see that somebody writes, or stopped. Nothing happens when they can't write in a channel.
   *
   * @throws ConversationNotFoundError
   */
  async typing(
    { id, organizationId }: MemberCaller,
    conversationId: string,
    isTyping: boolean,
  ): Promise<void> {
    const person = await this.uow.runFor(organizationId, async () => {
      const { type, role } = await this.access.find(conversationId, id);
      if (type === "CHANNEL" && role !== "ADMIN") return undefined;
      return this.show(organizationId, id);
    });
    if (person === undefined) return;
    await this.live.toConversation(
      organizationId,
      conversationId,
      {
        type: "TYPING_CHANGED",
        body: { conversationId, person, typing: isTyping },
      },
      { exceptUserId: id },
    );
  }

  /**
   * Asks the other person of a direct conversation for attention. In a group, nothing happens.
   *
   * @throws ConversationNotFoundError
   */
  async poke(
    { id, organizationId }: MemberCaller,
    conversationId: string,
  ): Promise<void> {
    const poke = await this.uow.runFor(organizationId, async () => {
      const { type } = await this.access.find(conversationId, id);
      if (type !== "DIRECT") return undefined;
      const members = await this.access.members(conversationId);
      return {
        person: await this.show(organizationId, id),
        userIds: members
          .map(({ userId }) => userId)
          .filter((userId) => userId !== id),
      };
    });
    if (poke === undefined) return;
    await this.live.toPeople(organizationId, poke.userIds, {
      type: "POKED",
      body: { conversationId, person: poke.person },
    });
  }

  private async show(organizationId: string, userId: string): Promise<Person> {
    return personIn(await this.people.of(organizationId, [userId]), userId);
  }
}
