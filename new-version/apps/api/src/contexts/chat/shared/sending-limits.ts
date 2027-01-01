import { Injectable } from "@nestjs/common";
import { RateLimitedError } from "@/shared/errors/shared-errors.js";
import { RateLimiter } from "@/shared/rate-limits/rate-limiter.js";

/** How often a person may do something, over all their devices. */
export interface SendingLimit {
  readonly name: string;
  readonly count: number;
  readonly seconds: number;
}

/** The limits of the chat (`contracts/asyncapi.yaml`). Over HTTP and over the live connection, the same limit counts for the same thing. */
export const LIMITS = {
  sendMessage: { name: "sendMessage", count: 60, seconds: 10 },
  updateReceipt: { name: "updateReceipt", count: 300, seconds: 10 },
  /** Editing and deleting together. */
  changeMessage: { name: "changeMessage", count: 60, seconds: 60 },
  typing: { name: "typing", count: 40, seconds: 10 },
  poke: { name: "poke", count: 5, seconds: 60 },
} as const satisfies Record<string, SendingLimit>;

/** Counts what a person does. It counts with the names of `LiveLimits` of `shared/live`, so that both ways count together. */
@Injectable()
export class SendingLimits {
  constructor(private readonly limiter: RateLimiter) {}

  /** @throws RateLimitedError when it is one too many. */
  async take(
    { name, count, seconds }: SendingLimit,
    userId: string,
  ): Promise<void> {
    const { hits, endsInMs } = await this.limiter.count(
      `live:${name}:${userId}`,
      seconds * 1000,
    );
    if (hits > count) throw new RateLimitedError(Math.ceil(endsInMs / 1000));
  }
}
