import type {
  MessageCall,
  MessageFile,
  MessageType,
  StoredMessage,
} from "../../../../shared/message.js";

/** A message that has its number. */
export interface NewStoredMessage {
  readonly id: string;
  readonly clientMessageId: string;
  readonly conversationId: string;
  readonly number: number;
  readonly senderUserId: string;
  readonly type: MessageType;
  readonly text?: string | undefined;
  readonly file?: MessageFile | undefined;
  readonly call?: MessageCall | undefined;
  readonly replyToNumber?: number | undefined;
  readonly createdAt: Date;
}

/** Which part of a conversation somebody wants. */
export interface HistoryQuery {
  /** The newest message when they joined: nothing up to it is found. */
  readonly joinedNumber: number;
  readonly beforeNumber?: number | undefined;
  readonly afterNumber?: number | undefined;
  readonly limit: number;
}

/** Keeps the messages. Every call is inside `runFor(organizationId, …)`, and finds only what belongs to it. */
export abstract class MessageRepository {
  abstract find(messageId: string): Promise<StoredMessage | undefined>;
  abstract findByClientId(
    clientMessageId: string,
  ): Promise<StoredMessage | undefined>;
  abstract findByCall(callId: string): Promise<StoredMessage | undefined>;
  /**
   * With `afterNumber` the lowest first, else the highest first: those next to what was asked for.
   */
  abstract history(
    conversationId: string,
    query: HistoryQuery,
  ): Promise<StoredMessage[]>;
  /** False when a message has its `clientMessageId` already. */
  abstract add(message: NewStoredMessage): Promise<boolean>;
  abstract setText(messageId: string, text: string, at: Date): Promise<void>;
  /** Removes what it says. Its number stays. */
  abstract empty(messageId: string, at: Date): Promise<void>;
  abstract markRecorded(messageId: string, at: Date): Promise<void>;
  /** Whether a message that isn't deleted has the file. */
  abstract isFileUsed(fileId: string): Promise<boolean>;
}
