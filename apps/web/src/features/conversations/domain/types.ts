// The parts of the contract that the rules of this feature need. A domain file knows nothing of the client that brings them.

/** One conversation as the person who gets it sees it. */
export interface Conversation {
  id: string;
  type: "DIRECT" | "GROUP" | "CHANNEL";
  name?: string;
  pictureFileId?: string;
  otherMember?: Person;
  createdByUserId?: string;
  myRole: "ADMIN" | "MEMBER";
  memberCount: number;
  lastNumber: number;
  lastMessage?: Message;
  unreadCount: number;
  myDeliveredNumber: number;
  myReadNumber: number;
  deliveredToAllNumber?: number;
  readByAllNumber?: number;
  lastActivityAt: string;
  createdAt: string;
}

/** Somebody, with enough to draw them. */
export interface Person {
  userId: string;
  name: string;
  handle?: string;
  pictureFileId?: string;
}

/** A message, as far as the list and the previews need it. */
export interface Message {
  id: string;
  clientMessageId: string;
  conversationId: string;
  number: number;
  sender: Person;
  type:
    "TEXT" | "FILE" | "IMAGE" | "AUDIO" | "VOICE" | "VIDEO" | "LIKE" | "CALL";
  text?: string;
  file?: { id: string; name: string; contentType: string; sizeBytes: number };
  call?: {
    callId: string;
    video: boolean;
    outcome: "COMPLETED" | "MISSED";
    durationSeconds: number;
    recorded: boolean;
  };
  replyTo?: {
    id: string;
    number: number;
    sender?: Person;
    type: Message["type"];
    text?: string;
  };
  createdAt: string;
  changedAt: string;
  editedAt?: string;
  deletedAt?: string;
}

/** How far somebody is in a conversation. */
export interface ConversationReceipt {
  conversationId: string;
  userId: string;
  deliveredNumber: number;
  readNumber: number;
  deliveredToAllNumber?: number;
  readByAllNumber?: number;
}
