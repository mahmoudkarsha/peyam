/** A message to clients, as `contracts/asyncapi.yaml` describes it. */
export interface ChatNews {
  readonly type:
    | "MESSAGE_CREATED"
    | "MESSAGE_CHANGED"
    | "RECEIPT_CHANGED"
    | "CONVERSATION_CHANGED"
    | "CONVERSATION_REMOVED"
    | "TYPING_CHANGED"
    | "POKED";
  readonly body: object;
}

/** What is called after the transaction, and never fails: what it tells is saved, and who missed it asks for it. */
export type AfterCommit = () => Promise<void>;

/**
 * What the chat needs of the live connection (`shared/live`): telling people something, and who hears what is sent to a conversation. Every
 * call comes after the transaction, and none of them fails.
 */
export abstract class ChatLive {
  /** To all devices of these people. */
  abstract toPeople(
    organizationId: string,
    userIds: readonly string[],
    news: ChatNews,
  ): Promise<void>;

  /** To everybody who entered the conversation. */
  abstract toConversation(
    organizationId: string,
    conversationId: string,
    news: ChatNews,
    exceptions?: { readonly exceptUserId?: string },
  ): Promise<void>;

  abstract enter(
    organizationId: string,
    conversationId: string,
    userIds: readonly string[],
  ): Promise<void>;
  abstract leave(
    organizationId: string,
    conversationId: string,
    userIds: readonly string[],
  ): Promise<void>;
  /** The conversation is gone. */
  abstract close(organizationId: string, conversationId: string): Promise<void>;
}

/** Tells nobody. Until `shared/live` is here. */
export class NobodyHears extends ChatLive {
  async toPeople(): Promise<void> {
    return Promise.resolve();
  }
  async toConversation(): Promise<void> {
    return Promise.resolve();
  }
  async enter(): Promise<void> {
    return Promise.resolve();
  }
  async leave(): Promise<void> {
    return Promise.resolve();
  }
  async close(): Promise<void> {
    return Promise.resolve();
  }
}
