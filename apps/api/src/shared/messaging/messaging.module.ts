import {
  type Abstract,
  type BeforeApplicationShutdown,
  type DynamicModule,
  Inject,
  Injectable,
  Logger,
  Module,
  type OnApplicationBootstrap,
  type Type,
} from "@nestjs/common";
import { setTimeout as sleep } from "node:timers/promises";
import { Broker } from "./broker.js";
import { Database } from "./database.js";
import { Inbox } from "./inbox.js";
import { type JobWatch, NOT_WATCHED } from "./job-watch.js";
import type { Message, MessageKind } from "./message.js";
import { Outbox, OutboxPublisher } from "./outbox.js";

/** What the app sends its messages with. */
export interface MessagingOptions {
  /** The app's folder name. */
  app: string;
  /** Carries the jobs. Left out when `async.jobs` is `none` or `database`. */
  jobs?: Broker;
  /** Carries the events. May be the same one as `jobs`. */
  events?: Broker;
  /** The app's `UnitOfWork`, as it is provided in the app. */
  database: Abstract<Database>;
  /** `RunningJobs` of `src/shared/running/`. Without it, nobody measures the messages, or pauses them during an overload. */
  watch?: Type<JobWatch>;
}

const OPTIONS = Symbol("MessagingOptions");
const WATCH = Symbol("JobWatch");
/** How long the loop waits when there is nothing to send, and after a failure. */
const IDLE_MS = 500;
const AFTER_FAILURE_MS = 5000;
const CHECK_FAILED_MS = 60_000;

/** Sends what is in the outbox, as long as the app runs, and tells when messages failed for good. */
@Injectable()
export class MessagingWorker
  implements OnApplicationBootstrap, BeforeApplicationShutdown
{
  private readonly logger = new Logger(MessagingWorker.name);
  private readonly stopping = new AbortController();
  private readonly brokers: readonly Broker[];
  private readonly publishers: readonly OutboxPublisher[];
  private loops: Promise<unknown> = Promise.resolve();
  private readonly watch: JobWatch;
  private timer?: NodeJS.Timeout;

  constructor(
    @Inject(OPTIONS) { app, jobs, events }: MessagingOptions,
    @Inject(Database) database: Database,
    @Inject(WATCH) watch: JobWatch,
  ) {
    const onUndeliverable = (error: Error, { id, type }: Message) => {
      this.logger.warn(
        { err: error, message_id: id, message_type: type },
        "A message can't be sent. It is tried again",
      );
    };
    this.watch = watch;
    this.brokers = [
      ...new Set([jobs, events].filter((broker) => broker !== undefined)),
    ];
    const all = { app, database, onUndeliverable };
    this.publishers = [
      ...(jobs === undefined
        ? []
        : [new OutboxPublisher({ ...all, kind: "job", broker: jobs })]),
      ...(events === undefined
        ? []
        : [new OutboxPublisher({ ...all, kind: "event", broker: events })]),
    ];
  }

  onApplicationBootstrap(): void {
    for (const broker of this.brokers) this.watch.pauseWithApp(broker);
    this.loops = Promise.all(
      this.publishers.map((publisher) => this.sendAll(publisher)),
    );
    this.timer = setInterval(() => void this.checkFailed(), CHECK_FAILED_MS);
  }

  /**
   * Needs `protectApp(app)` of `src/shared/running/`, or else `app.enableShutdownHooks()`. Runs before the connections to
   * the database are closed.
   */
  async beforeApplicationShutdown(): Promise<void> {
    this.stopping.abort();
    clearInterval(this.timer);
    await this.loops;
    await Promise.all(this.brokers.map((broker) => broker.close()));
  }

  private async sendAll(publisher: OutboxPublisher): Promise<void> {
    while (!this.stopping.signal.aborted) {
      const pause = await publisher.publishNext().then(
        (sent) => (sent > 0 ? 0 : IDLE_MS),
        (error: unknown) => {
          this.logger.warn(
            { err: error },
            "Messages couldn't be sent. They stay in the outbox, and are tried again",
          );
          return AFTER_FAILURE_MS;
        },
      );
      await sleep(pause, undefined, { signal: this.stopping.signal }).catch(
        () => undefined,
      );
    }
  }

  private async checkFailed(): Promise<void> {
    try {
      const counts = await Promise.all([
        ...this.brokers.map((broker) => broker.failedMessages()),
        ...this.publishers.map((publisher) => publisher.stuck()),
      ]);
      const failed = counts.reduce((sum, count) => sum + count, 0);
      if (failed > 0)
        this.logger.error(
          { failed },
          "Messages failed for good, or nobody takes them. See the runbook",
        );
    } catch (error) {
      this.logger.warn(
        { err: error },
        "The failed messages couldn't be counted",
      );
    }
  }
}

function kindsOf({ jobs, events }: MessagingOptions): readonly MessageKind[] {
  return [
    ...(jobs === undefined ? [] : ["job" as const]),
    ...(events === undefined ? [] : ["event" as const]),
  ];
}

/** Imported once, in the app's root module. Features then inject `Outbox` and `Inbox`. */
@Module({})
export class MessagingModule {
  static forRoot(options: MessagingOptions): DynamicModule {
    return {
      module: MessagingModule,
      global: true,
      providers: [
        { provide: OPTIONS, useValue: options },
        options.watch === undefined
          ? { provide: WATCH, useValue: NOT_WATCHED }
          : { provide: WATCH, useExisting: options.watch },
        { provide: Database, useExisting: options.database },
        {
          provide: Outbox,
          inject: [Database],
          useFactory: (database: Database) =>
            new Outbox(options.app, database, kindsOf(options)),
        },
        {
          provide: Inbox,
          inject: [Database, WATCH],
          useFactory: (database: Database, watch: JobWatch) =>
            new Inbox(
              database,
              { job: options.jobs, event: options.events },
              watch,
            ),
        },
        MessagingWorker,
      ],
      exports: [Outbox, Inbox],
    };
  }
}
