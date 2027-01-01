import type {
  ConversationRole,
  ConversationType,
  GroupType,
  Membership,
} from "../../domain/conversation.js";

/** A group or a channel to make. */
export interface NewGroup {
  readonly id: string;
  readonly type: GroupType;
  readonly name: string;
  readonly pictureFileId?: string | undefined;
  readonly createdByUserId: string;
  readonly idempotencyKey?: string | undefined;
}

/** A conversation of two people to make. */
export interface NewDirect {
  readonly id: string;
  readonly directKey: string;
  readonly createdByUserId: string;
}

/** Who joins a conversation. */
export interface Joining {
  readonly conversationId: string;
  readonly userIds: readonly string[];
  readonly role: ConversationRole;
}

/** What an admin changes. What is missing stays, and `null` removes the picture. */
export interface ConversationChanges {
  readonly name?: string | undefined;
  readonly pictureFileId?: string | null | undefined;
}

/** A conversation, for what the server itself writes or tells. */
export interface ConversationPlace {
  readonly type: ConversationType;
  readonly name?: string;
  readonly memberCount: number;
  readonly newestMemberNumber: number;
}

/** A part of the members. */
export interface MemberRange {
  readonly after?: string | undefined;
  readonly limit: number;
}

/** How far somebody is. */
export interface Receipt {
  readonly deliveredNumber: number;
  readonly readNumber: number;
}

/** Somebody in a conversation. */
export interface ConversationMember extends Receipt {
  readonly userId: string;
  readonly role: ConversationRole;
  readonly joinedNumber: number;
  readonly joinedAt: Date;
}

/** Keeps the conversations and who is in them. Every call is inside `runFor(organizationId, …)`, and finds only what belongs to it. */
export abstract class ConversationRepository {
  /** Nobody else changes the conversation until the transaction ends. Called before anything of it is read that the change depends on. */
  abstract hold(conversationId: string): Promise<void>;
  abstract membership(
    conversationId: string,
    userId: string,
  ): Promise<Membership | undefined>;
  /** What is known of a conversation without somebody in it. Undefined when it was deleted. */
  abstract place(
    conversationId: string,
  ): Promise<ConversationPlace | undefined>;
  abstract findDirect(directKey: string): Promise<string | undefined>;
  /** What the same person made with this key in the last 24 hours. */
  abstract findByKey(
    userId: string,
    idempotencyKey: string,
  ): Promise<string | undefined>;
  /** False when somebody was faster with the same key. */
  abstract addGroup(group: NewGroup): Promise<boolean>;
  /** False when the two have one. */
  abstract addDirect(direct: NewDirect): Promise<boolean>;
  /** They see what comes from now on. Who is in it already is left out. Who joined is the answer. */
  abstract join(joining: Joining): Promise<string[]>;
  /** Takes somebody out, and remembers it for their apps. */
  abstract takeOut(conversationId: string, userId: string): Promise<void>;
  /** Makes whoever is in it for the longest time an admin, when there is none. */
  abstract appointAdmin(conversationId: string): Promise<void>;
  abstract countAdmins(conversationId: string): Promise<number>;
  abstract setRole(
    conversationId: string,
    userId: string,
    role: ConversationRole,
  ): Promise<void>;
  abstract change(
    conversationId: string,
    changes: ConversationChanges,
  ): Promise<void>;
  /** Takes everybody out, and hides it. Who was in it is the answer. */
  abstract close(conversationId: string): Promise<string[]>;
  /** Removes a closed one, when its messages are gone. */
  abstract remove(conversationId: string): Promise<void>;
  /** Removes some messages of a closed one. What files they had is the answer; undefined when there are none left. */
  abstract removeMessages(
    conversationId: string,
    limit: number,
  ): Promise<string[] | undefined>;
  /** Those of these files that no message and no conversation has any more. */
  abstract withoutUsed(fileIds: readonly string[]): Promise<string[]>;
  abstract idsOf(userId: string): Promise<string[]>;
  abstract member(
    conversationId: string,
    userId: string,
  ): Promise<ConversationMember | undefined>;
  /** The members of several conversations, by the conversation. */
  abstract membersOfAll(
    conversationIds: readonly string[],
  ): Promise<ReadonlyMap<string, ConversationMember[]>>;
  /** All members, or those after one of them, in the order of their IDs. */
  abstract members(
    conversationId: string,
    range?: MemberRange,
  ): Promise<ConversationMember[]>;
  /** The groups and channels that somebody joined before a moment. */
  abstract groupsJoinedBefore(
    userId: string,
    before: Date,
    limit: number,
  ): Promise<string[]>;
  /** Forgets who was taken out of what before a moment. */
  abstract forgetRemovals(before: Date): Promise<void>;
  /** The number of the next message. The conversation is held from then on. */
  abstract takeNumber(conversationId: string, at: Date): Promise<number>;
  /** Something in it changed that an app shows in its list. */
  abstract touch(conversationId: string): Promise<void>;
  /** Only up, and never above the newest message. Undefined when nothing changed. */
  abstract raise(
    conversationId: string,
    userId: string,
    receipt: Receipt,
  ): Promise<Receipt | undefined>;
  /** Somebody who had read everything before the newest message has read this one too. */
  abstract raiseWhoIsUpToDate(
    conversationId: string,
    userId: string,
  ): Promise<void>;
}
