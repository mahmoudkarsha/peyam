import { Injectable } from "@nestjs/common";
import { RateLimitedError } from "@/shared/errors/shared-errors.js";
import { RateLimiter } from "@/shared/rate-limits/rate-limiter.js";
import {
  CallClientMessages,
  type ClientLimit,
} from "../../../../../shared/client-messages.js";
import { CallClients } from "../../../application/ports/call-clients.js";

/** Until the live connection is in this branch, nobody is connected. */
@Injectable()
export class UnconnectedClients extends CallClients {
  toPeople(): Promise<void> {
    return Promise.resolve();
  }

  toConversation(): Promise<void> {
    return Promise.resolve();
  }

  toOrganization(): Promise<void> {
    return Promise.resolve();
  }

  toConnection(): Promise<void> {
    return Promise.resolve();
  }

  isOpen(): Promise<boolean> {
    return Promise.resolve(true);
  }
}

/** Until then, nobody sends a message either. The limits count already, under the names of the live connection. */
@Injectable()
export class UnconnectedClientMessages extends CallClientMessages {
  constructor(private readonly limiter: RateLimiter) {
    super();
  }

  on(): void {
    // Nobody is connected.
  }

  whenLost(): void {
    // Nobody is connected.
  }

  async take(
    { name, count, seconds }: ClientLimit,
    userId: string,
  ): Promise<void> {
    const { hits, endsInMs } = await this.limiter.count(
      `live:${name}:${userId}`,
      seconds * 1000,
    );
    if (hits > count) throw new RateLimitedError(Math.ceil(endsInMs / 1000));
  }
}
