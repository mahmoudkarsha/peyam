import { Inject, Injectable, Logger } from "@nestjs/common";
import type { Redis } from "ioredis";
import type { OrganizationStanding } from "@/shared/authentication/organization-standings.js";
import { MEMORY_CACHE } from "@/shared/memory/memory.module.js";
import { StandingCache } from "../../../application/ports/standing-cache.js";

/** So that a value which a request read just before a change can't count for long. */
const SECONDS = 10;

/** Remembers the standing in Redis, for all copies of the app together. */
@Injectable()
export class RedisStandingCache extends StandingCache {
  private readonly logger = new Logger(RedisStandingCache.name);

  constructor(@Inject(MEMORY_CACHE) private readonly redis: Redis) {
    super();
  }

  async get(organizationId: string): Promise<OrganizationStanding | undefined> {
    const found = await this.tried(async () =>
      this.redis.get(keyOf(organizationId)),
    );
    return found ? (JSON.parse(found) as OrganizationStanding) : undefined;
  }

  async set(
    organizationId: string,
    standing: OrganizationStanding,
  ): Promise<void> {
    await this.tried(async () =>
      this.redis.set(
        keyOf(organizationId),
        JSON.stringify(standing),
        "EX",
        SECONDS,
      ),
    );
  }

  async forget(organizationId: string): Promise<void> {
    await this.tried(async () => this.redis.del(keyOf(organizationId)));
  }

  private async tried<Result>(
    work: () => Promise<Result>,
  ): Promise<Result | undefined> {
    try {
      return await work();
    } catch (error) {
      this.logger.warn(
        { err: error },
        "the standing isn't cached at the moment",
      );
      return undefined;
    }
  }
}

const keyOf = (organizationId: string) => `standing:${organizationId}`;
