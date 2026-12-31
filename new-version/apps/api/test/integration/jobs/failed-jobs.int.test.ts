import { randomUUID } from "node:crypto";
import { Injectable, Module, type OnModuleInit } from "@nestjs/common";
import { Queue, Worker } from "bullmq";
import { Redis } from "ioredis";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { ConcurrentChangeError } from "@/shared/errors/shared-errors.js";
import { FailedJobs } from "@/shared/jobs/failed-jobs.js";
import { Jobs } from "@/shared/jobs/jobs.js";
import { startApp, type TestApp } from "../../support/app.js";
import { REDIS } from "../../support/databases.js";

const SECRET = "what-the-customer-wrote";
const PREFIX = "api:bull";
const SOON = { timeout: 10_000 };

@Injectable()
class Refusal implements OnModuleInit {
  refuses = true;
  constructor(private readonly jobs: Jobs) {}

  onModuleInit(): void {
    this.jobs.receiveLong("refuse-bell", () => {
      if (this.refuses) throw new ConcurrentChangeError();
      return Promise.resolve();
    });
  }
}

@Module({ providers: [Refusal] })
class RefusalModule {}

let test: TestApp;
let redis: Redis;
beforeAll(async () => {
  test = await startApp({ imports: [RefusalModule] });
  redis = new Redis(REDIS, { maxRetriesPerRequest: null });
});
afterAll(async () => {
  await test.app.close();
  await redis.quit();
});

const messageOf = (queue: string, organizationid?: string) => ({
  specversion: "1.0",
  id: randomUUID(),
  type: `api.${queue}`,
  source: "/api",
  subject: SECRET,
  time: new Date().toISOString(),
  datacontenttype: "application/json",
  data: { text: SECRET },
  ...(organizationid === undefined ? {} : { organizationid }),
});

/** Puts jobs into a queue that the app doesn't know, and lets each of them fail once. */
async function failedIn(name: string, count: number): Promise<string[]> {
  const queue = new Queue(name, { connection: redis, prefix: PREFIX });
  const worker = new Worker(
    name,
    () => Promise.reject(new Error(`could not read ${SECRET}`)),
    { connection: redis, prefix: PREFIX },
  );
  const ids = Array.from({ length: count }, () => randomUUID());
  for (const id of ids) {
    const message = messageOf(name);
    // oxlint-disable-next-line no-await-in-loop -- one after the other, so their times differ
    await queue.add(message.type, message, { jobId: id });
  }
  await vi.waitFor(async () => {
    expect(await queue.getFailedCount()).toBe(count);
  }, SOON);
  await worker.close();
  await queue.close();
  return ids;
}

const listed = async (queue: string, limit: number) => {
  const failed = test.app.get(FailedJobs);
  const ids: string[] = [];
  let cursor: string | undefined;
  do {
    // oxlint-disable-next-line no-await-in-loop
    const page = await failed.list(queue, { limit, cursor });
    ids.push(...page.items.map(({ id }) => id));
    cursor = page.nextCursor;
  } while (cursor !== undefined);
  return ids;
};

it("names the queues with failed jobs, and how many, also those that this process never used", async () => {
  await failedIn("ring-bell", 2);
  await failedIn("paint-bell", 1);
  const queues = await test.app.get(FailedJobs).queues();
  const names = queues.map(({ name }) => name);
  expect(queues).toEqual(
    expect.arrayContaining([
      { name: "paint-bell", failedJobs: 1 },
      { name: "ring-bell", failedJobs: 2 },
    ]),
  );
  expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)));
});

it("lists a queue that this process never used, newest first, in pages", async () => {
  const ids = await failedIn("never-used", 5);

  expect(await listed("never-used", 2)).toEqual(ids.toReversed());
  const { items, nextCursor } = await test.app
    .get(FailedJobs)
    .list("never-used", { limit: 5 });
  expect(nextCursor).toBeUndefined();
  expect(items[0]).toEqual({
    id: ids.at(-1),
    queue: "never-used",
    name: "never-used",
    errorCode: "INTERNAL_ERROR",
    attemptsMade: 1,
    createdAt: expect.any(Date) as Date,
    finishedAt: expect.any(Date) as Date,
  });
  expect(JSON.stringify(items)).not.toContain(SECRET);
});

it("skips no job when many failed in the same millisecond", async () => {
  const ids = await failedIn("same-moment", 7);
  for (const id of ids)
    // oxlint-disable-next-line no-await-in-loop
    await redis.zadd(`${PREFIX}:same-moment:failed`, 1000, id);

  expect(await listed("same-moment", 3)).toEqual(ids.toSorted().toReversed());
});

it("keeps the code of the app's error and the organization of the job", async () => {
  const organizationId = randomUUID();
  const queue = new Queue("refuse-bell", { connection: redis, prefix: PREFIX });
  const message = messageOf("refuse-bell", organizationId);
  await queue.add(message.type, message, {
    jobId: message.id,
    removeOnComplete: true,
  });
  const failed = test.app.get(FailedJobs);
  await vi.waitFor(async () => {
    expect(await failed.find("refuse-bell", message.id)).toMatchObject({
      name: "refuse-bell",
      organizationId,
      errorCode: "CONCURRENT_CHANGE",
    });
  }, SOON);

  test.app.get(Refusal).refuses = false;
  await expect(failed.retry("refuse-bell", message.id)).resolves.toBe(
    "retried",
  );
  await vi.waitFor(async () => {
    expect(await queue.getJob(message.id)).toBeUndefined();
  }, SOON);
  await expect(failed.retry("refuse-bell", message.id)).resolves.toBe(
    "not-found",
  );
  await queue.close();
});

it("starts a job once when two retry it at the same moment", async () => {
  const [id = ""] = await failedIn("retried-twice", 1);
  const failed = test.app.get(FailedJobs);

  const outcomes = await Promise.all([
    failed.retry("retried-twice", id),
    failed.retry("retried-twice", id),
  ]);

  expect(outcomes.toSorted()).toEqual(["not-failed", "retried"]);
  expect(await redis.llen(`${PREFIX}:retried-twice:wait`)).toBe(1);
  await expect(failed.find("retried-twice", id)).resolves.toBeUndefined();
});

it("finds nothing where there is nothing, and creates nothing by looking", async () => {
  const failed = test.app.get(FailedJobs);

  await expect(failed.list("no-such-queue", { limit: 5 })).resolves.toEqual({
    items: [],
  });
  await expect(failed.list("not:a queue", { limit: 5 })).resolves.toEqual({
    items: [],
  });
  await expect(failed.retry("no-such-queue", "1")).resolves.toBe("not-found");
  await expect(
    failed.list("never-used", { limit: 5, cursor: "nonsense" }),
  ).rejects.toMatchObject({ code: "VALIDATION_FAILED" });
  await expect(redis.exists(`${PREFIX}:no-such-queue:meta`)).resolves.toBe(0);
});
