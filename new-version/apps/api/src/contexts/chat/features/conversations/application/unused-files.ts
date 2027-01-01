import { Injectable } from "@nestjs/common";
import { FileUses } from "../../files/index.js";
import { ConversationRepository } from "./ports/conversation.repository.js";

/** Gives files free that a message or a conversation had. Every call joins the transaction in which that ended. */
@Injectable()
export class UnusedFiles {
  constructor(
    private readonly conversations: ConversationRepository,
    private readonly files: FileUses,
  ) {}

  /** Those that no other message and no other conversation has. The same file can be in several. */
  async release(
    organizationId: string,
    fileIds: readonly string[],
  ): Promise<void> {
    if (fileIds.length === 0) return;
    await this.files.hold(organizationId, fileIds);
    await this.files.release(
      organizationId,
      await this.conversations.withoutUsed(fileIds),
    );
  }
}
