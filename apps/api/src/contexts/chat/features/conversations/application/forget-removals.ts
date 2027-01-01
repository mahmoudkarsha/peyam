import { Injectable } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { ConversationRepository } from "./ports/conversation.repository.js";

/** A day longer than a cursor of the changes counts: nobody can ask for them any more. */
const KEPT_MS = 8 * 24 * 60 * 60_000;

/** Forgets who was taken out of which conversation, when every app has heard of it or must load everything again. */
@Injectable()
export class ForgetRemovals {
  constructor(
    private readonly conversations: ConversationRepository,
    private readonly uow: UnitOfWork,
  ) {}

  async run(organizationId: string): Promise<void> {
    await this.uow.runFor(organizationId, async () =>
      this.conversations.forgetRemovals(new Date(Date.now() - KEPT_MS)),
    );
  }
}
