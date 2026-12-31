import { Logger, type OnApplicationShutdown } from "@nestjs/common";
import { type Job, Queue } from "bullmq";
import { Redis } from "ioredis";
import { ErrorCode } from "@/shared/errors/generated/error-code.js";
import { ValidationFailedError } from "@/shared/errors/shared-errors.js";
import type { Page } from "@/shared/http/page.js";
import type { Message } from "@/shared/messaging/message.js";
import {
  type FailedJob,
  type FailedQueue,
  FailedJobs,
  type RetryOutcome,
} from "./failed-jobs.js";

/** As the contract's `QueueName`. Anything else is no queue, and never becomes part of a key. */
const QUEUE_NAME = /^[a-z][a-z0-9]*([.-][a-z0-9]+)*$/;
const MAX_QUEUES = 100;
const CURSOR = /^(\d{1,15}):(.{1,400})$/;

/** A place in a failed set, which BullMQ sorts by the time of the failure, and then by the ID. */
interface Position {
  readonly at: number;
  readonly id: string;
}

/** Reads the failed sets that BullMQ keeps, also of queues that this process never used. */
export class BullmqFailedJobs
  extends FailedJobs
  implements OnApplicationShutdown
{
  private readonly logger = new Logger(BullmqFailedJobs.name);
  private readonly prefix: string;
  private readonly connection: Redis;

  constructor(
    url: string,
    private readonly app: string,
  ) {
    super();
    this.prefix = `${app}:bull`;
    // Opened by the first call. Somebody waits for the answer, so a lost server is an error soon.
    this.connection = new Redis(url, {
      lazyConnect: true,
      maxRetriesPerRequest: 1,
    });
    this.connection.on("error", (error: unknown) => {
      this.logger.error({ err: error }, "Redis has a problem");
    });
  }

  async queues(): Promise<FailedQueue[]> {
    const start = `${this.prefix}:`;
    const end = ":failed";
    const names = new Set<string>();
    // Step by step, because KEYS would hold up everybody else's calls.
    const scan = this.connection.scanStream({
      match: `${start}*${end}`,
      type: "zset",
      count: 1000,
    });
    for await (const keys of scan as AsyncIterable<string[]>)
      for (const key of keys) names.add(key.slice(start.length, -end.length));
    const sorted = [...names]
      .filter((name) => QUEUE_NAME.test(name))
      .sort((a, b) => a.localeCompare(b))
      .slice(0, MAX_QUEUES);
    const counts = await Promise.all(
      sorted.map(async (name) =>
        this.connection.zcard(`${start}${name}${end}`),
      ),
    );
    return sorted
      .map((name, index) => ({ name, failedJobs: counts[index] ?? 0 }))
      .filter(({ failedJobs }) => failedJobs > 0);
  }

  async list(
    queue: string,
    { limit, cursor }: { limit: number; cursor?: string | undefined },
  ): Promise<Page<FailedJob>> {
    const after = cursor === undefined ? undefined : positionOf(cursor);
    if (!QUEUE_NAME.test(queue)) return { items: [] };
    // One more than asked says whether there is a next page.
    const found = await this.positions(queue, limit + 1, after);
    const shown = found.slice(0, limit);
    const jobs = await this.inQueue(queue, async (source) =>
      Promise.all(
        shown.map(
          async ({ id }) => (await source.getJob(id)) as Job | undefined,
        ),
      ),
    );
    const items = jobs
      // Retried or deleted since its ID was read.
      .filter((job) => job !== undefined)
      .map((job) => this.failedJobOf(queue, job));
    const last = shown.at(-1);
    return found.length > limit && last !== undefined
      ? { items, nextCursor: `${last.at}:${last.id}` }
      : { items };
  }

  async find(queue: string, id: string): Promise<FailedJob | undefined> {
    if (!QUEUE_NAME.test(queue)) return undefined;
    return this.inQueue(queue, async (source) => {
      const job = (await source.getJob(id)) as Job | undefined;
      if (job === undefined || !(await job.isFailed())) return undefined;
      return this.failedJobOf(queue, job);
    });
  }

  async retry(queue: string, id: string): Promise<RetryOutcome> {
    if (!QUEUE_NAME.test(queue)) return "not-found";
    return this.inQueue(queue, async (source) => {
      const job = (await source.getJob(id)) as Job | undefined;
      if (job === undefined) return "not-found";
      try {
        // Redis moves it in one step, so only one of two callers gets through.
        await job.retry("failed", {
          resetAttemptsMade: true,
          resetAttemptsStarted: true,
        });
        return "retried";
      } catch (error) {
        const state = await job.getState();
        if (state === "failed") throw error;
        return state === "unknown" ? "not-found" : "not-failed";
      }
    });
  }

  onApplicationShutdown(): void {
    this.connection.disconnect();
  }

  private async positions(
    queue: string,
    count: number,
    after: Position | undefined,
  ): Promise<Position[]> {
    const key = `${this.prefix}:${queue}:failed`;
    const read = async (max: string, min: string, limit: number) => {
      const flat = await this.connection.zrevrangebyscore(
        key,
        max,
        min,
        "WITHSCORES",
        "LIMIT",
        0,
        limit,
      );
      return flat.flatMap((id, index) =>
        index % 2 === 0 ? [{ id, at: Number(flat[index + 1]) }] : [],
      );
    };
    if (after === undefined) return read("+inf", "-inf", count);
    // Those of the same millisecond that the page before didn't show, then the older ones.
    const same = await read(`${after.at}`, `${after.at}`, -1);
    const older = await read(`(${after.at}`, "-inf", count);
    return [...same.filter(({ id }) => id < after.id), ...older].slice(
      0,
      count,
    );
  }

  /** A queue for one call: keeping one for every name that somebody asks for would grow without end. */
  private async inQueue<Result>(
    name: string,
    work: (queue: Queue) => Promise<Result>,
  ): Promise<Result> {
    const queue = new Queue(name, {
      connection: this.connection,
      prefix: this.prefix,
      // Reading a queue that doesn't exist must not create it.
      skipMetasUpdate: true,
    });
    queue.on("error", (error: unknown) => {
      this.logger.error({ err: error }, "a queue has a problem");
    });
    try {
      return await work(queue);
    } finally {
      await queue.close();
    }
  }

  private failedJobOf(queue: string, job: Job): FailedJob {
    // Work at fixed times has no message.
    const message = job.data as Partial<Message> | undefined;
    const progress = job.progress as { errorCode?: string | null } | number;
    const code =
      typeof progress === "object" ? (progress.errorCode ?? undefined) : "";
    const { organizationid } = message ?? {};
    return {
      id: job.id ?? "",
      queue,
      name: job.name.startsWith(`${this.app}.`)
        ? job.name.slice(this.app.length + 1)
        : job.name,
      ...(organizationid === undefined
        ? {}
        : { organizationId: organizationid }),
      errorCode:
        Object.values(ErrorCode).find((known) => known === code) ??
        ErrorCode.INTERNAL_ERROR,
      attemptsMade: job.attemptsMade,
      createdAt: new Date(job.timestamp),
      ...(job.finishedOn === undefined
        ? {}
        : { finishedAt: new Date(job.finishedOn) }),
    };
  }
}

function positionOf(cursor: string): Position {
  const [, at, id] = CURSOR.exec(cursor) ?? [];
  if (at === undefined || id === undefined)
    throw new ValidationFailedError([
      { field: "cursor", code: "WRONG_FORMAT" },
    ]);
  return { at: Number(at), id };
}
