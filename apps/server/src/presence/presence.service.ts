import { Inject, Injectable } from '@nestjs/common';
import type { Redis } from 'ioredis';
import type { PresenceEvent } from '@messenger/shared';
import { REDIS } from '../infra/tokens.js';

/** A socket is considered alive for this long after its last heartbeat. */
export const PRESENCE_TTL_MS = 60_000;
export const PRESENCE_HEARTBEAT_MS = 20_000;

const userKey = (userId: string) => `presence:u:${userId}`;
const ONLINE = 'presence:online';
const LAST_SEEN = 'presence:lastseen';

/**
 * Cluster-wide presence in Redis (horizontal-scaling rule 1):
 * - `presence:u:<userId>` ZSET of socketId → expiry timestamp
 * - `presence:online` ZSET of userId → latest expiry (lets the worker find users whose
 *   node crashed without a clean disconnect)
 * - `presence:lastseen` HASH userId → ISO time
 */
@Injectable()
export class PresenceService {
  constructor(@Inject(REDIS) private readonly redis: Redis) {}

  /** Registers a socket; returns true if the user just came online. */
  async connect(userId: string, socketId: string): Promise<boolean> {
    const now = Date.now();
    const exp = now + PRESENCE_TTL_MS;
    const res = await this.redis
      .multi()
      .zremrangebyscore(userKey(userId), '-inf', now)
      .zcard(userKey(userId))
      .zadd(userKey(userId), exp, socketId)
      .pexpire(userKey(userId), PRESENCE_TTL_MS * 2)
      .zadd(ONLINE, exp, userId)
      .exec();
    const before = Number(res?.[1]?.[1] ?? 0);
    return before === 0;
  }

  /** Unregisters a socket; returns the last-seen time if the user went offline. */
  async disconnect(userId: string, socketId: string): Promise<string | null> {
    const now = Date.now();
    const res = await this.redis
      .multi()
      .zrem(userKey(userId), socketId)
      .zremrangebyscore(userKey(userId), '-inf', now)
      .zcard(userKey(userId))
      .exec();
    const remaining = Number(res?.[2]?.[1] ?? 0);
    if (remaining > 0) return null;
    return this.markOffline(userId);
  }

  private async markOffline(userId: string): Promise<string> {
    const iso = new Date().toISOString();
    await this.redis.multi().zrem(ONLINE, userId).hset(LAST_SEEN, userId, iso).exec();
    return iso;
  }

  /** Refreshes the expiry of sockets held by this node. */
  async heartbeat(entries: { userId: string; socketId: string }[]): Promise<void> {
    if (entries.length === 0) return;
    const exp = Date.now() + PRESENCE_TTL_MS;
    const m = this.redis.multi();
    for (const e of entries) {
      m.zadd(userKey(e.userId), 'XX', exp, e.socketId);
      m.pexpire(userKey(e.userId), PRESENCE_TTL_MS * 2);
      m.zadd(ONLINE, exp, e.userId);
    }
    await m.exec();
  }

  /** Users whose sockets all expired (crashed node). Called by the worker. Returns them. */
  async sweepExpired(): Promise<{ userId: string; lastSeen: string }[]> {
    const now = Date.now();
    const candidates = await this.redis.zrangebyscore(ONLINE, '-inf', now, 'LIMIT', 0, 500);
    const offline: { userId: string; lastSeen: string }[] = [];
    for (const userId of candidates) {
      await this.redis.zremrangebyscore(userKey(userId), '-inf', now);
      const alive = await this.redis.zcard(userKey(userId));
      if (alive > 0) continue;
      offline.push({ userId, lastSeen: await this.markOffline(userId) });
    }
    return offline;
  }

  async status(userIds: string[]): Promise<PresenceEvent[]> {
    if (userIds.length === 0) return [];
    const now = Date.now();
    const m = this.redis.multi();
    for (const id of userIds) m.zcount(userKey(id), now, '+inf');
    m.hmget(LAST_SEEN, ...userIds);
    const res = (await m.exec()) ?? [];
    const lastSeen = (res[userIds.length]?.[1] as (string | null)[]) ?? [];
    return userIds.map((userId, i) => {
      const online = Number(res[i]?.[1] ?? 0) > 0;
      return { userId, online, lastSeen: online ? null : (lastSeen[i] ?? null) };
    });
  }

  async onlineCount(userIds: string[]): Promise<number> {
    return (await this.status(userIds)).filter((s) => s.online).length;
  }
}
