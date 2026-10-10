import { Inject, Injectable } from '@nestjs/common';
import type { Redis } from 'ioredis';
import { REDIS } from '../infra/tokens.js';

/** Fixed-window limiter shared by all replicas (Redis). */
@Injectable()
export class RateLimitService {
  constructor(@Inject(REDIS) private readonly redis: Redis) {}

  /** Returns true if the action is allowed. */
  async hit(key: string, limit: number, windowSeconds: number): Promise<boolean> {
    const k = `rl:${key}:${Math.floor(Date.now() / 1000 / windowSeconds)}`;
    const res = await this.redis.multi().incr(k).expire(k, windowSeconds + 1).exec();
    return Number(res?.[0]?.[1] ?? 0) <= limit;
  }
}
