import { Inject, Injectable, Logger } from "@nestjs/common";
import type { Redis } from "ioredis";
import { RateLimitedError } from "@/shared/errors/shared-errors.js";
import { MEMORY_STORE } from "@/shared/memory/memory.module.js";

/** Counts and sets the end in one step, so no counter can be left without an end. */
const COUNT = `
local hits = redis.call("INCR", KEYS[1])
if hits == 1 then redis.call("PEXPIRE", KEYS[1], ARGV[1]) end
return { hits, redis.call("PTTL", KEYS[1]) }`;

/** How often something happened in the time that is running. */
export interface Count {
  readonly hits: number;
  readonly endsInMs: number;
}

/** Counts in Redis, so that all copies of the app count together (SEC-HTTP-07). */
@Injectable()
export class RateLimiter {
  private readonly logger = new Logger(RateLimiter.name);

  constructor(@Inject(MEMORY_STORE) private readonly redis: Redis) {}

  /** Counts one more. Without Redis it counts nothing: a limit protects the app, and must not stop it. */
  async count(key: string, windowMs: number): Promise<Count> {
    try {
      const [hits, endsInMs] = (await this.redis.eval(
        COUNT,
        1,
        `limit:${key}`,
        windowMs,
      )) as [number, number];
      return { hits, endsInMs };
    } catch (error) {
      this.logger.warn({ err: error }, "requests aren't counted at the moment");
      return { hits: 0, endsInMs: windowMs };
    }
  }

  /** How often it happened until now, without counting one more. */
  async look(key: string, windowMs: number): Promise<Count> {
    try {
      const [hits, endsInMs] = await Promise.all([
        this.redis.get(`limit:${key}`),
        this.redis.pttl(`limit:${key}`),
      ]);
      return { hits: Number(hits ?? 0), endsInMs: Math.max(0, endsInMs) };
    } catch (error) {
      this.logger.warn({ err: error }, "requests aren't counted at the moment");
      return { hits: 0, endsInMs: windowMs };
    }
  }

  /** Begins again at 0, such as after a right password. */
  async forget(key: string): Promise<void> {
    try {
      await this.redis.del(`limit:${key}`);
    } catch (error) {
      this.logger.warn({ err: error }, "a counter goes on counting");
    }
  }

  /** @throws RateLimitedError when it is one too many within a minute. */
  async takeOne(key: string, perMinute: number): Promise<void> {
    const { hits, endsInMs } = await this.count(key, 60_000);
    if (hits > perMinute)
      throw new RateLimitedError(Math.ceil(endsInMs / 1000));
  }

  /** The same for the login, in the form that Better Auth wants. */
  async consume(
    key: string,
    { window, max }: { window: number; max: number },
  ): Promise<{ allowed: boolean; retryAfter: number | null }> {
    const { hits, endsInMs } = await this.count(`login:${key}`, window * 1000);
    return hits > max
      ? { allowed: false, retryAfter: Math.ceil(endsInMs / 1000) }
      : { allowed: true, retryAfter: null };
  }
}
