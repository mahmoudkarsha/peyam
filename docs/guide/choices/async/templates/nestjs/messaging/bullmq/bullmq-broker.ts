import { DelayedError, type Job, Queue, WaitingError, Worker } from "bullmq";
import { Redis } from "ioredis";
import { Broker, type Receive, type Subscription, UndeliverableError } from "../broker.js";
import { Intake } from "../intake.js";
import type { Message, MessageKind } from "../message.js";

export interface BullmqOptions {
  /** `MEMORY_STORE_URL`: `redis://api:<password>@valkey-store:6379`. Never the cache (ASYNC-REDIS-01). */
  url: string;
  /** The app's folder name. Its login reaches only keys that start with it. */
  app: string;
  /** Called for everything that goes wrong: a lost connection, or a handler that threw. */
  onError: (error: unknown) => void;
}

/** Waits 10 s after the first failure, then 20 s, 40 s … so 8 tries take about 20 minutes (ASYNC-REDIS-03). */
const RETRIES = { attempts: 8, backoff: { type: "exponential", delay: 10_000 } };
/** How often a job may be cut off by a stop or a crash. BullMQ allows only one, and a second deploy would end a long job. */
const MAX_CUT_OFF = 3;
/** When an organization has all its places, its next jobs come again after 2 to 4 seconds, and the others go first. */
const TURN_MS = 2000;

/**
 * Jobs over BullMQ, in Valkey or Redis. The worker runs in the app itself, next to the requests. Each kind of job has a
 * queue with its name.
 */
export class BullmqBroker extends Broker {
  private readonly app: string;
  private readonly onError: BullmqOptions["onError"];
  private readonly connection: Redis;
  private readonly prefix: string;
  private readonly intake = new Intake();
  private readonly queues = new Map<string, Queue<Message>>();
  private readonly workers: Worker<Message>[] = [];

  constructor({ url, app, onError }: BullmqOptions) {
    super();
    this.app = app;
    this.onError = onError;
    this.prefix = `${app}:bull`;
    // Workers wait for the server as long as it takes. So BullMQ wants no limit here.
    this.connection = new Redis(url, { maxRetriesPerRequest: null });
    this.connection.on("error", onError);
  }

  async publish(kind: MessageKind, message: Message): Promise<void> {
    if (kind !== "job") throw new UndeliverableError("BullMQ carries only jobs. Events need async.events");
    // The same message twice is one job, as long as the first is still there. Afterwards, the inbox knows it.
    await this.queueOf(message.type).add(message.type, message, {
      ...RETRIES,
      jobId: message.id,
      removeOnComplete: true,
      removeOnFail: false,
    });
  }

  subscribe({ types, concurrency = 5, perOrganization }: Subscription, receive: Receive): void {
    for (const type of types) {
      this.queueOf(type);
      const places = new Places(perOrganization ?? Math.max(1, Math.floor(concurrency / 2)));
      const worker = new Worker<Message>(this.nameOf(type), (job) => this.work(job, receive, places), {
        connection: this.connection,
        prefix: this.prefix,
        concurrency,
        maxStalledCount: MAX_CUT_OFF,
      });
      worker.on("error", this.onError);
      worker.on("failed", (_job, error) => this.onError(error));
      this.workers.push(worker);
    }
  }

  async failedMessages(): Promise<number> {
    const counts = await Promise.all([...this.queues.values()].map((queue) => queue.getFailedCount()));
    return counts.reduce((sum, count) => sum + count, 0);
  }

  async retryFailed(): Promise<void> {
    await Promise.all([...this.queues.values()].map((queue) => queue.retryJobs({ state: "failed" })));
  }

  pause(): void {
    this.intake.pause();
    // `true`: without waiting for the jobs that run.
    for (const worker of this.workers) void worker.pause(true).catch(this.onError);
  }

  resume(): void {
    this.intake.resume();
    for (const worker of this.workers) void worker.resume();
  }

  async close(): Promise<void> {
    this.intake.close();
    await Promise.all(this.workers.map((worker) => worker.close()));
    await Promise.all([...this.queues.values()].map((queue) => queue.close()));
    await this.connection.quit();
  }

  private async work(job: Job<Message>, receive: Receive, places: Places): Promise<void> {
    // A worker that was just waiting for a job may still get one after the pause. It goes back without being counted.
    if (!(await this.intake.mayStart())) {
      await job.moveToWait(job.token);
      throw new WaitingError();
    }
    const { organizationid } = job.data;
    if (!places.take(organizationid)) {
      // This isn't a failure either, so it isn't counted.
      await job.moveToDelayed(Date.now() + TURN_MS * (1 + Math.random()), job.token);
      throw new DelayedError();
    }
    try {
      await receive(job.data, job.attemptsMade + 1);
    } finally {
      places.giveBack(organizationid);
    }
  }

  private queueOf(type: string): Queue<Message> {
    const name = this.nameOf(type);
    const known = this.queues.get(name);
    if (known !== undefined) return known;
    const queue = new Queue<Message>(name, { connection: this.connection, prefix: this.prefix });
    queue.on("error", this.onError);
    this.queues.set(name, queue);
    return queue;
  }

  /** `api.send-invoice` is the queue `send-invoice`: the app's name is in the prefix. */
  private nameOf(type: string): string {
    return type.slice(this.app.length + 1);
  }
}

/** Counts the jobs of each organization that are being worked on, for one kind of job in this copy of the app. */
class Places {
  private readonly most: number;
  private readonly taken = new Map<string, number>();

  constructor(most: number) {
    this.most = most;
  }

  /** False when the organization has all of its places. A job of nobody always gets one. */
  take(organization: string | undefined): boolean {
    if (organization === undefined) return true;
    const count = this.taken.get(organization) ?? 0;
    if (count >= this.most) return false;
    this.taken.set(organization, count + 1);
    return true;
  }

  giveBack(organization: string | undefined): void {
    if (organization === undefined) return;
    const count = (this.taken.get(organization) ?? 0) - 1;
    if (count > 0) this.taken.set(organization, count);
    else this.taken.delete(organization);
  }
}
