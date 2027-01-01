import type { MessageCall } from "../../../../shared/message.js";
import type { ConversationType } from "../../../conversations/index.js";

/** A call that is over, without the names of people. */
export interface PastCallRow {
  /** The ID of its message. */
  readonly id: string;
  readonly endedAt: Date;
  readonly startedByUserId: string;
  readonly call: MessageCall;
  readonly conversationId: string;
  readonly conversationType: ConversationType;
  readonly conversationName?: string;
  /** The other person of a direct conversation. */
  readonly otherUserId?: string;
}

/** Which part of the list somebody wants. */
export interface PastCallsPage {
  /** Only those that nobody answered and that somebody else started. */
  readonly onlyMissed: boolean;
  readonly after?: { readonly endedAt: Date; readonly id: string };
  readonly limit: number;
}

/** Reads the calls from the messages. Every call is inside `runFor(organizationId, …)`, and finds only what belongs to it. */
export abstract class PastCalls {
  /**
   * Those of the conversations that somebody is in, from after they joined, without deleted ones. The newest first.
   */
  abstract list(userId: string, page: PastCallsPage): Promise<PastCallRow[]>;
}
