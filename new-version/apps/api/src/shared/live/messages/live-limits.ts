import { Injectable } from "@nestjs/common";
import { RateLimitedError } from "@/shared/errors/shared-errors.js";
import { RateLimiter } from "@/shared/rate-limits/rate-limiter.js";

/** How often a person may do something, over all their devices. */
export interface LiveLimit {
  /** The same as over HTTP when both count together: `sendMessage`. */
  readonly name: string;
  readonly count: number;
  readonly seconds: number;
}

/** Counts what a person does. A feature with the same operation over HTTP takes from the same limit there. */
@Injectable()
export class LiveLimits {
  constructor(private readonly limiter: RateLimiter) {}

  /** @throws RateLimitedError when it is one too many. */
  async take(
    { name, count, seconds }: LiveLimit,
    userId: string,
  ): Promise<void> {
    const { hits, endsInMs } = await this.limiter.count(
      `live:${name}:${userId}`,
      seconds * 1000,
    );
    if (hits > count) throw new RateLimitedError(Math.ceil(endsInMs / 1000));
  }
}
