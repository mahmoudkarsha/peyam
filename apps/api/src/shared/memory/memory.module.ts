import {
  Global,
  Inject,
  Logger,
  Module,
  type OnApplicationShutdown,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Redis } from "ioredis";
import type { Env } from "@/config/env.schema.js";

/** Asks Nest for the Redis whose data may be lost at any time. */
export const MEMORY_CACHE = Symbol("Redis for what may be lost");
/** Asks Nest for the Redis that writes to disk: counters, and what several copies of the app share. */
export const MEMORY_STORE = Symbol("Redis for what must stay");

const logger = new Logger("MemoryModule");

/**
 * The two connections to Redis (DATA-MEM-02). Every key gets `api:` in front, because the app's login reaches no others.
 * Jobs have a connection of their own.
 */
@Global()
@Module({
  providers: [
    {
      provide: MEMORY_CACHE,
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) =>
        connect(config.get("MEMORY_CACHE_URL", { infer: true })),
    },
    {
      provide: MEMORY_STORE,
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) =>
        connect(config.get("MEMORY_STORE_URL", { infer: true })),
    },
  ],
  exports: [MEMORY_CACHE, MEMORY_STORE],
})
export class MemoryModule implements OnApplicationShutdown {
  constructor(
    @Inject(MEMORY_CACHE) private readonly cache: Redis,
    @Inject(MEMORY_STORE) private readonly store: Redis,
  ) {}

  async onApplicationShutdown(): Promise<void> {
    await Promise.allSettled([this.cache.quit(), this.store.quit()]);
  }
}

function connect(url: string): Redis {
  // A request must not wait for long when Redis is away: whoever asks decides how to go on without it.
  const redis = new Redis(url, {
    keyPrefix: "api:",
    commandTimeout: 1000,
    maxRetriesPerRequest: 1,
  });
  redis.on("error", (error) => {
    logger.error({ err: error }, "the connection to Redis has a problem");
  });
  return redis;
}
