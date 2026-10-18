import type { Redis } from 'ioredis';

/** Redis keys of call state (shared by the P2P and SFU paths; see docs/plans/calls-sfu-recording.md). */
export const callKeys = {
  call: (id: string) => `call:${id}`,
  ice: (id: string) => `call:${id}:ice`,
  /** userIds currently connected to the SFU room (kept in sync from webhooks) */
  members: (id: string) => `call:${id}:members`,
  /** userId -> sessionId that holds the user's seat (session revoke removes it) */
  seats: (id: string) => `call:${id}:seats`,
  /** userIds being rung (SFU) */
  ringing: (id: string) => `call:${id}:ringing`,
  /** `${userId}:${source}` -> LiveKit track sid (moderation mutes by sid) */
  tracks: (id: string) => `call:${id}:tracks`,
  /** the conversation's active SFU call id (SET NX: one call per conversation) */
  conv: (conversationId: string) => `call:conv:${conversationId}`,
  /** one call per user at a time (both paths) */
  busy: (userId: string) => `call:busy:${userId}`,
  /** P2P: the call currently ringing for this user (phones woken by push) */
  ringingUser: (userId: string) => `call:ringing:${userId}`,
  /** a moderator removed the user: no rejoin for a while */
  removed: (id: string, userId: string) => `call:${id}:removed:${userId}`,
};

/** Upper bound for any call's Redis state. */
export const CALL_TTL_S = 4 * 3600;

/** Deletes `key` only if it still holds `value` (no clobbering a newer call). */
const DEL_IF_EQUALS = `if redis.call('get', KEYS[1]) == ARGV[1] then return redis.call('del', KEYS[1]) else return 0 end`;

export async function delIfEquals(redis: Redis, key: string, value: string): Promise<boolean> {
  return (await redis.eval(DEL_IF_EQUALS, 1, key, value)) === 1;
}
