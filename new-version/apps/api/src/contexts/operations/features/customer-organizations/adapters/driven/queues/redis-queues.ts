import { Injectable, Logger, type OnApplicationShutdown } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Queue } from "bullmq";
import { Redis } from "ioredis";
import type { Env } from "@/config/env.schema.js";
import {
  type QueueNumbers,
  Queues,
} from "../../../application/ports/queues.js";

/** Where the app's jobs are: `api:bull:<queue>:…`. */
const PREFIX = "api:bull";

/** Reads the queues that BullMQ keeps, also those that this process never used. */
@Injectable()
export class RedisQueues extends Queues implements OnApplicationShutdown {
  private readonly logger = new Logger(RedisQueues.name);
  private readonly connection: Redis;

  constructor(config: ConfigService<Env, true>) {
    super();
    // Opened by the first call. Somebody waits for the answer, so a lost server is an error soon.
    this.connection = new Redis(
      config.get("MEMORY_STORE_URL", { infer: true }),
      {
        lazyConnect: true,
        maxRetriesPerRequest: 1,
        commandTimeout: 2000,
      },
    );
    this.connection.on("error", (error) => {
      this.logger.warn({ err: error }, "the queues can't be read");
    });
  }

  async numbers(): Promise<QueueNumbers[] | undefined> {
    try {
      const names = await this.names();
      return await Promise.all(names.map(async (name) => this.countsOf(name)));
    } catch (error) {
      this.logger.warn({ err: error }, "the queues can't be read");
      return undefined;
    }
  }

  onApplicationShutdown(): void {
    this.connection.disconnect();
  }

  private async names(): Promise<string[]> {
    const names: string[] = [];
    let cursor = "0";
    do {
      // Step by step, because KEYS would hold up everybody else's calls.
      // oxlint-disable-next-line no-await-in-loop
      const [next, keys] = await this.connection.scan(
        cursor,
        "MATCH",
        `${PREFIX}:*:meta`,
        "COUNT",
        1000,
      );
      cursor = next;
      names.push(
        ...keys.map((key) => key.slice(PREFIX.length + 1, -":meta".length)),
      );
    } while (cursor !== "0");
    return [...new Set(names)].sort((a, b) => a.localeCompare(b));
  }

  private async countsOf(name: string): Promise<QueueNumbers> {
    const queue = new Queue(name, {
      connection: this.connection,
      prefix: PREFIX,
      skipMetasUpdate: true,
    });
    queue.on("error", (error: unknown) => {
      this.logger.warn({ err: error }, "a queue has a problem");
    });
    try {
      const counts = await queue.getJobCounts(
        "waiting",
        "prioritized",
        "active",
        "failed",
        "delayed",
      );
      return {
        name,
        waiting: (counts["waiting"] ?? 0) + (counts["prioritized"] ?? 0),
        active: counts["active"] ?? 0,
        failed: counts["failed"] ?? 0,
        delayed: counts["delayed"] ?? 0,
      };
    } finally {
      await queue.close();
    }
  }
}
