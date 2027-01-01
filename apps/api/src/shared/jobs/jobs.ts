import { Injectable } from "@nestjs/common";
import type { Broker } from "@/shared/messaging/broker.js";
import type { Handler, Inbox } from "@/shared/messaging/inbox.js";
import type { JobWatch } from "@/shared/messaging/job-watch.js";
import { traced } from "@/shared/telemetry/traced.js";
import type { Schedule, Schedules } from "./schedules.js";

/** How a kind of job is worked on. */
export interface JobOptions {
  /**
   * How many at the same time, in each copy of the worker. 5 without it. Work that takes longer than a few seconds also needs a limit for one
   * organization, of at most half of them, counted in the database, where all copies see it (TENANT-08a).
   */
  readonly concurrency?: number;
  /** For work that is slow by design (PROD-HEAVY-02c). */
  readonly slowAfterSeconds?: number;
}

/** What {@link Jobs} works with. */
export interface JobParts {
  readonly inbox: Inbox;
  readonly broker: Broker;
  readonly watch: JobWatch;
  readonly schedules: Schedules;
  /** False in a container that leaves the jobs to another one (`RUNS_RECEIVERS`). */
  readonly receives: boolean;
}

/**
 * Where features say which jobs they do. A process with `RUNS_RECEIVERS=false` ignores it (ASYNC-RUN-01b).
 * To start a job, use `Outbox`.
 */
@Injectable()
export class Jobs {
  /** The queues of all kinds of jobs, also of those that this process doesn't do. */
  private readonly queues = new Set<string>(["schedules"]);

  constructor(private readonly parts: JobParts) {}

  /** Whether a feature does jobs in this queue, or it is the one of the schedules. */
  knows(queue: string): boolean {
    return this.queues.has(queue);
  }

  /**
   * Does the jobs of this name. What `work` writes is saved together with the note that the job is done, in a transaction for the
   * organization of the job. So it is for work that takes seconds.
   */
  receive(name: string, work: Handler, options: JobOptions = {}): void {
    this.claim(name);
    if (!this.parts.receives) return;
    this.parts.inbox.subscribe(
      { kind: "job", receiver: name, types: [`api.${name}`], ...options },
      async (message) => traced(`jobs.${name}`, async () => work(message)),
    );
  }

  /**
   * Does jobs that wait for others, such as a run that asks a model for minutes. No transaction is open, because it would keep a
   * connection to the database for all that time. `work` opens short ones itself, with `runFor(message.organizationid, …)`.
   *
   * The same job can come twice, also after half of it was done. So `work` has to notice that itself, for example by the status of its row.
   */
  receiveLong(name: string, work: Handler, options: JobOptions = {}): void {
    const { broker, watch, receives } = this.parts;
    this.claim(name);
    if (!receives) return;
    broker.subscribe(
      { kind: "job", receiver: name, types: [`api.${name}`], ...options },
      async (message, attempt) =>
        watch.run(
          {
            name,
            id: message.id,
            attempt,
            sentAt: new Date(message.time),
            slowAfterSeconds: options.slowAfterSeconds,
          },
          async () => traced(`jobs.${name}`, async () => work(message)),
        ),
    );
  }

  /**
   * A queue has one kind of work. With two, each would get about half of the other's jobs, and no test of one feature alone shows it.
   *
   * @throws Error when a feature does jobs of this name already, so that the app doesn't start.
   */
  private claim(name: string): void {
    if (this.queues.has(name))
      throw new Error(`Two features do the job ${name}. Each needs its own.`);
    this.queues.add(name);
  }

  /** Does work at fixed times. It opens its own transactions. */
  schedule(schedule: Schedule, work: () => Promise<void>): void {
    if (!this.parts.receives) return;
    this.parts.schedules.add(schedule, async () =>
      traced(`schedules.${schedule.name}`, work),
    );
  }
}
