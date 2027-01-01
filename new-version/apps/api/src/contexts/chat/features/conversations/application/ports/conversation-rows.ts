import type { StoredMessage } from "../../../../shared/message.js";
import type {
  ConversationRole,
  ConversationType,
} from "../../domain/conversation.js";

/** A conversation as one of its members sees it, without the names of people. */
export interface ConversationRow {
  readonly id: string;
  readonly type: ConversationType;
  readonly name?: string;
  readonly pictureFileId?: string;
  readonly createdByUserId: string;
  /** The reader. */
  readonly userId: string;
  readonly role: ConversationRole;
  readonly joinedNumber: number;
  readonly deliveredNumber: number;
  readonly readNumber: number;
  /** The other person of a direct conversation. */
  readonly otherUserId?: string;
  readonly memberCount: number;
  readonly lastNumber: number;
  /** The newest message, when the reader may see it. */
  readonly lastMessage?: StoredMessage;
  /** The lowest numbers of all others. Missing when there are many members. */
  readonly deliveredToAllNumber?: number;
  readonly readByAllNumber?: number;
  readonly lastActivityAt: Date;
  readonly createdAt: Date;
}

/** Where a page of somebody's conversations begins. */
export interface ConversationPage {
  readonly after?: { readonly lastActivityAt: Date; readonly id: string };
  readonly limit: number;
}

/** Reads conversations with everything that a list of them draws, in one statement. Every call is inside `runFor(organizationId, …)`. */
export abstract class ConversationRows {
  /** Those of these that somebody is in. */
  abstract find(
    userId: string,
    conversationIds: readonly string[],
  ): Promise<ConversationRow[]>;
  /** The last active first. */
  abstract list(
    userId: string,
    page: ConversationPage,
  ): Promise<ConversationRow[]>;
  /** One conversation for each of these members. */
  abstract forMembers(
    conversationId: string,
    userIds: readonly string[],
  ): Promise<ConversationRow[]>;
}
