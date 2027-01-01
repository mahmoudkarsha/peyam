import {
  type BeforeApplicationShutdown,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
} from "@nestjs/common";
import { type Job, Queue, Worker } from "bullmq";
import { Redis } from "ioredis";
import type { RunningJobs } from "@/shared/running/jobs/running-jobs.js";
import { type Schedule, Schedules } from "./schedules.js";

const QUEUE = "schedules";
const PREFIX = "api:bull";
/** What failed three times waits for its next turn. */
const OPTIONS = {
  attempts: 3,
  backoff: { type: "exponential", delay: 30_000 },
  removeOnComplete: true,
  removeOnFail: { count: 100 },
};

/** Schedules that BullMQ keeps in Redis. All copies of the app know the same ones, and each time only one of them does the work. */
@Injectable()
export class BullmqSchedules
  extends Schedules
  implements OnApplicationBootstrap, BeforeApplicationShutdown
{
  private readonly logger = new Logger(BullmqSchedules.name);
  private readonly works = new Map<string, () => Promise<void>>();
  private readonly schedules: Schedule[] = [];
  private close: () => Promise<void> = () => Promise.resolve();

  constructor(
    private readonly url: string,
    private readonly runningJobs: RunningJobs,
  ) {
    super();
  }

  add(schedule: Schedule, work: () => Promise<void>): void {
    if (this.works.has(schedule.name))
      throw new Error(`There are two schedules called ${schedule.name}`);
    this.schedules.push(schedule);
    this.works.set(schedule.name, work);
  }

  /** Only a worker has schedules, so other processes open no connection here. */
  async onApplicationBootstrap(): Promise<void> {
    if (this.schedules.length === 0) return;
    const connection = new Redis(this.url, { maxRetriesPerRequest: null });
    const queue = new Queue(QUEUE, { connection, prefix: PREFIX });
    const worker = new Worker(QUEUE, async (job) => this.work(job), {
      connection,
      prefix: PREFIX,
      concurrency: 5,
    });
    const report = (error: unknown) => {
      this.logger.error({ err: error }, "a schedule has a problem");
    };
    connection.on("error", report);
    queue.on("error", report);
    worker.on("error", report);
    worker.on("failed", (_job, error) => {
      report(error);
    });
    this.runningJobs.pauseWithApp({
      pause: () => {
        worker.pause(true).catch(report);
      },
      resume: () => {
        worker.resume().catch(report);
      },
    });
    this.close = async () => {
      await worker.close();
      await queue.close();
      await connection.quit();
    };
    await this.save(queue);
  }

  async beforeApplicationShutdown(): Promise<void> {
    await this.close();
  }

  /** Redis still knows the schedules of the release before, also those that are gone from the code. */
  private async save(queue: Queue): Promise<void> {
    await Promise.all(
      this.schedules.map(async ({ name, pattern }) =>
        queue.upsertJobScheduler(
          name,
          { pattern, tz: "UTC" },
          { name, opts: OPTIONS },
        ),
      ),
    );
    const saved = await queue.getJobSchedulers();
    const gone = saved.filter(({ key }) => !this.works.has(key));
    await Promise.all(
      gone.map(async ({ key }) => queue.removeJobScheduler(key)),
    );
  }

  private async work({ name, id = name, attemptsMade }: Job): Promise<void> {
    const work = this.works.get(name);
    // The release before may have left a job that this one doesn't know.
    if (work === undefined) return;
    await this.runningJobs.run({ name, id, attempt: attemptsMade + 1 }, work);
  }
}
