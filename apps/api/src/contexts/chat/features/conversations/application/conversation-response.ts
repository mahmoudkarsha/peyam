import {
  type MessageResponse,
  peopleIn,
  toMessageResponse,
} from "../../../shared/message.js";
import {
  type PeopleById,
  type Person,
  personIn,
} from "../../../shared/person.js";
import {
  type ConversationRole,
  type ConversationType,
  hasManyMembers,
} from "../domain/conversation.js";
import type { ConversationMember } from "./ports/conversation.repository.js";
import type { ConversationRow } from "./ports/conversation-rows.js";

/** A conversation as the person who gets it sees it, as the contract describes it: the same over HTTP and over the live connection. */
export interface ConversationResponse {
  id: string;
  type: ConversationType;
  name?: string;
  pictureFileId?: string;
  otherMember?: Person;
  createdByUserId: string;
  myRole: ConversationRole;
  memberCount: number;
  lastNumber: number;
  lastMessage?: MessageResponse;
  unreadCount: number;
  myDeliveredNumber: number;
  myReadNumber: number;
  deliveredToAllNumber?: number;
  readByAllNumber?: number;
  lastActivityAt: string;
  createdAt: string;
}

/** Somebody in a conversation, as the contract describes it. */
export interface ConversationMemberResponse extends Person {
  role: ConversationRole;
  deliveredNumber?: number;
  readNumber?: number;
  joinedAt: string;
}

/** Everybody whom a conversation names. */
export function peopleOf({
  otherUserId,
  lastMessage,
}: ConversationRow): string[] {
  return [
    ...(otherUserId === undefined ? [] : [otherUserId]),
    ...(lastMessage === undefined ? [] : peopleIn(lastMessage)),
  ];
}

/** Puts a conversation into the words of the contract. */
export function toConversationResponse(
  row: ConversationRow,
  people: PeopleById,
): ConversationResponse {
  const { otherUserId, lastMessage, joinedNumber, ...rest } = row;
  const { name, pictureFileId, deliveredToAllNumber, readByAllNumber } = rest;
  return {
    id: row.id,
    type: row.type,
    ...(name !== undefined && { name }),
    ...(pictureFileId !== undefined && { pictureFileId }),
    ...(otherUserId !== undefined && {
      otherMember: personIn(people, otherUserId),
    }),
    createdByUserId: row.createdByUserId,
    myRole: row.role,
    memberCount: row.memberCount,
    lastNumber: row.lastNumber,
    ...(lastMessage !== undefined && {
      lastMessage: toMessageResponse(lastMessage, joinedNumber, people),
    }),
    // Who joins has read what was there: nothing from before counts.
    unreadCount: row.lastNumber - row.readNumber,
    myDeliveredNumber: row.deliveredNumber,
    myReadNumber: row.readNumber,
    ...(deliveredToAllNumber !== undefined && { deliveredToAllNumber }),
    ...(readByAllNumber !== undefined && { readByAllNumber }),
    lastActivityAt: row.lastActivityAt.toISOString(),
    createdAt: row.createdAt.toISOString(),
  };
}

/** Puts a member into the words of the contract. How far they are is told only while the conversation is small. */
export function toMemberResponse(
  member: ConversationMember,
  memberCount: number,
  people: PeopleById,
): ConversationMemberResponse {
  const { userId, role, deliveredNumber, readNumber, joinedAt } = member;
  return {
    ...personIn(people, userId),
    role,
    ...(!hasManyMembers(memberCount) && { deliveredNumber, readNumber }),
    joinedAt: joinedAt.toISOString(),
  };
}
