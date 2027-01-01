import { randomUUID } from "node:crypto";
import { Injectable, Module, type OnModuleInit } from "@nestjs/common";
import { Queue, Worker } from "bullmq";
import { Redis } from "ioredis";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { Jobs } from "@/shared/jobs/jobs.js";
import { startApp, type TestApp } from "../../../support/app.js";
import { REDIS } from "../../../support/databases.js";
import { logged } from "../../../support/logged.js";
import {
  codeOf,
  entriesAbout,
  expectNowhere,
  statuses,
} from "../../../support/operations/console.js";
import type { Person } from "../../../support/people.js";

const SECRET = "what-the-customer-wrote";
const PREFIX = "api:bull";
const unique = (name: string) => `${name}-${randomUUID().slice(0, 8)}`;
const KNOWN = unique("known");
const FAILED = "/v1/operations/failed-jobs";

@Injectable()
class Quiet implements OnModuleInit {
  constructor(private readonly jobs: Jobs) {}

  onModuleInit(): void {
    this.jobs.receiveLong(KNOWN, async () => Promise.resolve());
  }
}

@Module({ providers: [Quiet] })
class QuietModule {}

let test: TestApp;
let admin: Person;
let redis: Redis;
beforeAll(async () => {
  test = await startApp({ imports: [QuietModule] });
  admin = await test.people.superAdmin();
  redis = new Redis(REDIS, { maxRetriesPerRequest: null });
});
afterAll(async () => {
  await test.app.close();
  await redis.quit();
});

/** A job of a customer that failed, in a queue that no code of the app does. */
async function failedIn(name: string): Promise<string> {
  const connection = { connection: redis, prefix: PREFIX };
  const queue = new Queue(name, connection);
  const worker = new Worker(
    name,
    async () => Promise.reject(new Error(`could not read ${SECRET}`)),
    connection,
  );
  const id = randomUUID();
  await queue.add(
    `api.${name}`,
    {
      id,
      type: `api.${name}`,
      subject: SECRET,
      data: { text: SECRET },
      organizationid: randomUUID(),
    },
    { jobId: id },
  );
  await vi.waitFor(
    async () => {
      expect(await queue.getFailedCount()).toBe(1);
    },
    { timeout: 20_000 },
  );
  await worker.close();
  await queue.close();
  return id;
}

const retry = async (queue: string, id: string) =>
  admin.post(`${FAILED}/${id}/retry?queue=${queue}`);

it("shows a failed job without anything of what it was given", async () => {
  const name = unique("q");
  const id = await failedIn(name);
  const bodies: unknown[] = [];

  const lines = await logged(async () => {
    const queues = await admin.get("/v1/operations/job-queues").expect(200);
    const list = await admin.get(`${FAILED}?queue=${name}`).expect(200);
    bodies.push(queues.body, list.body);
  });

  expect(bodies).toMatchObject([
    { items: expect.arrayContaining([{ name, failedJobs: 1 }]) as object },
    { items: [{ id, queue: name, errorCode: "INTERNAL_ERROR" }] },
  ]);
  const entries = await entriesAbout(name);
  expect(entries).toMatchObject([
    { action: "failed-job.viewed", actor_id: admin.id },
  ]);
  expectNowhere(SECRET, bodies, entries, lines);
});

it("runs a job once when two super admins try it again at the same moment", async () => {
  const name = unique("q");
  const id = await failedIn(name);

  const answers = await Promise.all([retry(name, id), retry(name, id)]);
  const later = await retry(name, id);

  expect(statuses(answers)).toEqual([204, 409]);
  expect(later.status).toBeGreaterThanOrEqual(400);
  expect(await redis.llen(`${PREFIX}:${name}:wait`)).toBe(1);
  const entries = await entriesAbout(id);
  expect(entries).toEqual([
    expect.objectContaining({
      action: "job.retried",
      actor_id: admin.id,
      after: { queue: name, name },
    }),
  ]);
  expectNowhere(SECRET, entries);
});

it("knows the queues of the app, also when nothing failed there", async () => {
  const empty = await admin.get(`${FAILED}?queue=${KNOWN}`).expect(200);
  const missing = await retry(KNOWN, randomUUID());

  expect(empty.body).toEqual({ items: [] });
  expect(missing.status).toBe(404);
  expect(codeOf(missing)).toBe("JOB_NOT_FOUND");
});

it.each(["", "?queue=", "?queue=no-such-queue", "?queue=a:b", "?queue=*"])(
  "refuses the queue in %j",
  async (query) => {
    await admin.get(`${FAILED}${query}`).expect(400);
    await admin.post(`${FAILED}/1/retry${query}`).expect(400);
  },
);

it("refuses the ID of a job that is longer than any", async () => {
  expect((await retry(KNOWN, "a".repeat(256))).status).toBe(400);
});
