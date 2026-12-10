import Dexie, { type Table } from 'dexie';
import type { ConversationDto, MemberProfile, MessageDto } from '@peyam/shared';

/** Local contact (contacts are local by design; verified against the org on add). */
export interface Contact {
  key: string; // `${orgId}:${userId}`
  orgId: string;
  userId: string;
  handle: string;
  name: string;
  addedAt: number;
}

/** Message waiting to be sent or that failed (optimistic UI + retry). */
export interface OutboxItem {
  uid: string;
  orgId: string;
  conversationId: string;
  type: MessageDto['type'];
  text?: string;
  fileId?: string;
  replyToId?: string;
  createdAt: number;
  status: 'pending' | 'failed';
  error?: string;
}

export interface CachedMessage extends MessageDto {
  orgId: string;
}
export interface CachedConversation extends ConversationDto {
  orgId: string;
}
export interface CachedMember extends MemberProfile {
  orgId: string;
  key: string;
}

/**
 * Per-user IndexedDB cache. The server is the source of truth; this makes startup instant
 * and keeps the outbox across reloads. One database per user avoids mixing accounts.
 */
export class PeyamDB extends Dexie {
  conversations!: Table<CachedConversation, string>;
  messages!: Table<CachedMessage, string>;
  members!: Table<CachedMember, string>;
  contacts!: Table<Contact, string>;
  outbox!: Table<OutboxItem, string>;
  meta!: Table<{ key: string; value: unknown }, string>;

  constructor(userId: string) {
    super(`peyam-${userId}`);
    this.version(1).stores({
      conversations: 'id, orgId, lastMessageAt',
      messages: 'id, [conversationId+seq], orgId, uid',
      members: 'key, orgId, userId',
      contacts: 'key, orgId, userId, handle',
      outbox: 'uid, orgId, conversationId, status',
      meta: 'key',
    });
  }
}

let current: PeyamDB | null = null;

export function openDb(userId: string): PeyamDB {
  if (current?.name !== `peyam-${userId}`) {
    current?.close();
    current = new PeyamDB(userId);
  }
  return current;
}

export function db(): PeyamDB {
  if (!current) throw new Error('Local DB not opened');
  return current;
}

export function closeDb() {
  current?.close();
  current = null;
}

/** Keep at most this many messages per conversation in the local cache. */
export const CACHE_MESSAGES_PER_CONVERSATION = 300;
