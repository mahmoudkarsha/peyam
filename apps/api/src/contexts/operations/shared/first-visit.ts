import { Inject, Injectable, Logger } from "@nestjs/common";
import type { Redis } from "ioredis";
import { MEMORY_STORE } from "@/shared/memory/memory.module.js";

const SAME_VISIT_SECONDS = 3600;

/** Reads of the same thing by the same person within an hour are one entry in the audit log: pages load it often. */
@Injectable()
export class FirstVisit {
  private readonly logger = new Logger(FirstVisit.name);

  constructor(@Inject(MEMORY_STORE) private readonly redis: Redis) {}

  /**
   * Runs `record` for the first visit of an hour. When it fails, the next visit is the first again. Without Redis every
   * visit counts: better an entry too many than none.
   */
  async record(visit: string, record: () => Promise<void>): Promise<void> {
    const key = `operations:visit:${visit}`;
    let isFirst = true;
    try {
      isFirst =
        (await this.redis.set(key, "1", "EX", SAME_VISIT_SECONDS, "NX")) ===
        "OK";
    } catch (error) {
      this.logger.warn({ err: error }, "could not look for an earlier visit");
    }
    if (!isFirst) return;
    try {
      await record();
    } catch (error) {
      await this.redis.del(key).catch(() => 0);
      throw error;
    }
  }
}
