import { Logger } from "@nestjs/common";
import { type Histogram, metrics } from "@opentelemetry/api";
import type { RunningSettings } from "../running-settings.js";
import type { RunningTask, RunningTasks } from "../running-tasks.js";

/** From a tenth of a second to ten minutes. OpenTelemetry's own steps are made for requests. */
const STEPS_SECONDS = [0.1, 0.5, 1, 5, 10, 30, 60, 120, 300, 600];

/** One job, or one message that is handled. */
export interface Job {
  /** What it does: `export-orders`. The same for all jobs of this kind. */
  name: string;
  id: string;
  /** 1 for the first try. */
  attempt: number;
  /** When it was put in the queue. */
  sentAt?: Date | undefined;
  /** For a job that is slow by design: its own number instead of `HEAVY_JOB_SECONDS` (PROD-HEAVY-02c). */
  slowAfterSeconds?: number | undefined;
}

/** Something that gives the app work, such as the connection to a queue. */
export interface JobSource {
  /** Takes nothing new. What is running goes on. */
  pause: () => void;
  resume: () => void;
}

/** Every job runs through here, so that it is measured, and seen while it runs (PROD-HEAVY-02). */
export class RunningJobs {
  private readonly logger = new Logger(RunningJobs.name);
  private readonly settings: RunningSettings;
  private readonly tasks: RunningTasks;
  private readonly sources: JobSource[] = [];
  private readonly duration = histogram("job.duration");
  private readonly wait = histogram("job.wait");
  private paused = false;

  constructor(settings: RunningSettings, tasks: RunningTasks) {
    this.settings = settings;
    this.tasks = tasks;
  }

  /** Runs `work`, and gives back what it returns or throws. */
  async run<Result>(job: Job, work: () => Promise<Result>): Promise<Result> {
    const task: RunningTask = {
      kind: "job",
      name: job.name,
      startedAt: performance.now(),
    };
    const stopWatching = this.watch(job, task);
    this.measureWait(job);
    this.tasks.start(task);
    let outcome = "failed";
    try {
      const result = await this.tasks.within(task, work);
      outcome = "done";
      return result;
    } finally {
      const seconds = this.tasks.end(task) / 1000;
      stopWatching();
      this.duration.record(seconds, {
        "job.name": job.name,
        "job.outcome": outcome,
      });
    }
  }

  /** From now on, `source` pauses while the app refuses requests, and when it stops (PROD-LOAD-03d). */
  pauseWithApp(source: JobSource): void {
    this.sources.push(source);
    if (this.paused) source.pause();
  }

  pause(): void {
    this.paused = true;
    for (const source of this.sources) source.pause();
  }

  resume(): void {
    this.paused = false;
    for (const source of this.sources) source.resume();
  }

  /** Logs the job once when it is slow, and while it runs: some never end. */
  private watch(
    { name, id, attempt, slowAfterSeconds }: Job,
    { startedAt }: RunningTask,
  ): () => void {
    const slowMs = (slowAfterSeconds ?? this.settings.heavyJobSeconds) * 1000;
    let logged = false;
    const logIfSlow = () => {
      const durationMs = Math.round(performance.now() - startedAt);
      if (logged || durationMs < slowMs) return;
      logged = true;
      this.logger.warn(
        { "event.name": "job.slow", job: name, jobId: id, attempt, durationMs },
        "A job is slow",
      );
    };
    // A timer may be a moment early.
    const timer = setTimeout(logIfSlow, slowMs + 1).unref();
    return () => {
      clearTimeout(timer);
      // A job that blocks the app also blocks the timer.
      logIfSlow();
    };
  }

  /** Only the first try: the others waited on purpose, because the one before failed. */
  private measureWait({ name, attempt, sentAt }: Job): void {
    if (attempt > 1 || sentAt === undefined) return;
    this.wait.record(Math.max(0, Date.now() - sentAt.getTime()) / 1000, {
      "job.name": name,
    });
  }
}

function histogram(name: string): Histogram {
  return metrics.getMeter("running").createHistogram(name, {
    unit: "s",
    advice: { explicitBucketBoundaries: STEPS_SECONDS },
  });
}
