import { ForbiddenError } from "@/shared/errors/shared-errors.js";
import { MANY_MEMBERS } from "../../../shared/many-members.js";
import {
  ConversationIsDirectError,
  ConversationLastAdminError,
} from "./conversation.errors.js";

/** What kind of conversation somebody makes. */
export type GroupType = "GROUP" | "CHANNEL";
/** `DIRECT` is between two people. In a `CHANNEL` only its admins write. */
export type ConversationType = "DIRECT" | GroupType;
/** In a direct conversation both are `MEMBER`. */
export type ConversationRole = "ADMIN" | "MEMBER";

/** A conversation and one person in it. */
export interface Membership {
  readonly conversationId: string;
  readonly userId: string;
  readonly type: ConversationType;
  readonly role: ConversationRole;
  readonly memberCount: number;
  /** The number of the newest message. */
  readonly lastNumber: number;
  /** The highest `joinedNumber` of all members. Everybody sees what comes after it. */
  readonly newestMemberNumber: number;
  /** The newest message when this person joined: they see what comes after it. */
  readonly joinedNumber: number;
  readonly pictureFileId?: string | undefined;
}

/**
 * Only its admins change a group or a channel.
 *
 * @throws ConversationIsDirectError for a direct conversation: nobody changes it.
 * @throws ForbiddenError for everybody else who is in it.
 */
export function assertMayManage({ type, role }: Membership): void {
  assertIsGroup(type);
  if (role !== "ADMIN") throw new ForbiddenError();
}

/** @throws ConversationIsDirectError */
export function assertIsGroup(type: ConversationType): void {
  if (type === "DIRECT") throw new ConversationIsDirectError();
}

/** @throws ConversationLastAdminError when nobody would be admin any more. */
export function assertAdminStays(
  { role }: Membership,
  wanted: ConversationRole,
  adminCount: number,
): void {
  if (role === "ADMIN" && wanted === "MEMBER" && adminCount === 1)
    throw new ConversationLastAdminError();
}

/** The same for both, whoever begins: so there is one conversation for the two. */
export function directKeyOf(one: string, other: string): string {
  return [one.toLowerCase(), other.toLowerCase()].toSorted().join(":");
}

/** Whether a job tells its members what changed, and nobody hears how far others have read. */
export function hasManyMembers(memberCount: number): boolean {
  return memberCount > MANY_MEMBERS;
}
