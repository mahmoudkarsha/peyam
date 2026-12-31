import { Injectable } from "@nestjs/common";
import type { ThrottlerStorage } from "@nestjs/throttler";
import { RateLimiter } from "./rate-limiter.js";

type Counted = Awaited<ReturnType<ThrottlerStorage["increment"]>>;

/** Lets `@nestjs/throttler` count in Redis. Its own way counts in each copy of the app alone. */
@Injectable()
export class RedisThrottlerStorage implements ThrottlerStorage {
  constructor(private readonly limiter: RateLimiter) {}

  async increment(key: string, ttl: number, limit: number): Promise<Counted> {
    const { hits, endsInMs } = await this.limiter.count(key, ttl);
    const seconds = Math.ceil(endsInMs / 1000);
    return {
      totalHits: hits,
      timeToExpire: seconds,
      isBlocked: hits > limit,
      timeToBlockExpire: seconds,
    };
  }
}
