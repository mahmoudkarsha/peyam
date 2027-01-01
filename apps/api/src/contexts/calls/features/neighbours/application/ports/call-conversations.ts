/** A conversation, as a call needs it. */
export interface CallConversation {
  readonly id: string;
  readonly type: "DIRECT" | "GROUP" | "CHANNEL";
  /** Missing with a direct one. */
  readonly name?: string | undefined;
  readonly memberIds: readonly string[];
  /** The admins of a group. */
  readonly adminIds: readonly string[];
}

/** Who is in which conversation: the area `chat` knows it. Opens its own transactions, or joins the one that is open. */
export abstract class CallConversations {
  /** Undefined when there is none, also when this person isn't in it. */
  abstract find(
    organizationId: string,
    conversationId: string,
    userId: string,
  ): Promise<CallConversation | undefined>;
  /** The same without a person, for work that nobody asked for. */
  abstract get(
    organizationId: string,
    conversationId: string,
  ): Promise<CallConversation | undefined>;
}
