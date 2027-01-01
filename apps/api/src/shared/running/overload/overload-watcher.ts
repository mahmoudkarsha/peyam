import { monitorEventLoopDelay } from "node:perf_hooks";
import { Logger } from "@nestjs/common";
import { metrics } from "@opentelemetry/api";
import type { RunningSettings } from "../running-settings.js";
import type { RunningTasks } from "../running-tasks.js";
import { Memory } from "./memory.js";
import { type Measured, Overload, type OverloadChange } from "./overload.js";

const LOOK_MS = 1000;
/** How often the event loop is checked. A check on time counts as this late. */
const RESOLUTION_MS = 10;
const BLOCKED_MS = 500;
const BLOCKED_PAUSE_MS = 10_000;
/** With so few open requests, a full memory isn't the load's fault. */
const LEAK_REQUESTS = 5;

/** What the watcher starts. The jobs pause while the app refuses, and a leak ends the app. */
export interface OverloadActions {
  pauseJobs: () => void;
  resumeJobs: () => void;
  restart: () => void;
}

/** Looks at the app once a second, and tells the others and the log what changed (PROD-LOAD-02 and 05). */
export class OverloadWatcher {
  private readonly logger = new Logger(OverloadWatcher.name);
  private readonly settings: RunningSettings;
  private readonly tasks: RunningTasks;
  private readonly overload: Overload;
  private readonly memory = new Memory();
  private readonly delay = monitorEventLoopDelay({ resolution: RESOLUTION_MS });
  private readonly refused = metrics
    .getMeter("running")
    .createCounter("app.requests.refused", { unit: "{request}" });
  private measured: Measured = {
    memoryPercent: 0,
    delayMs: 0,
    openRequests: 0,
  };
  private actions?: OverloadActions;
  private timer?: NodeJS.Timeout;
  private memoryFullSince?: number | undefined;
  private nextBlockedLine = 0;

  constructor(settings: RunningSettings, tasks: RunningTasks) {
    this.settings = settings;
    this.tasks = tasks;
    this.overload = new Overload(settings);
    metrics
      .getMeter("running")
      .createObservableGauge("app.overload.active")
      .addCallback((result) => {
        result.observe(this.overload.refusing ? 1 : 0);
      });
  }

  /** Begins when the app is ready. Its start is slow, and says nothing about load. */
  start(actions: OverloadActions): void {
    this.actions = actions;
    this.delay.enable();
    this.timer = setInterval(() => {
      this.look();
    }, LOOK_MS).unref();
  }

  stop(): void {
    clearInterval(this.timer);
    this.delay.disable();
  }

  /** Whether a request that comes now is refused. */
  refusesRequest(): boolean {
    const { openRequests } = this.tasks;
    this.tell(this.overload.lookAtRequests(openRequests, performance.now()), {
      ...this.measured,
      openRequests,
    });
    return this.overload.refusing;
  }

  countRefused(): void {
    this.overload.countRefused();
    this.refused.add(1);
  }

  private look(): void {
    const now = performance.now();
    this.measured = {
      delayMs: Math.max(0, Math.round(this.delay.max / 1e6) - RESOLUTION_MS),
      memoryPercent: this.memory.usedPercent(this.overload.memoryLimit),
      openRequests: this.tasks.openRequests,
    };
    this.delay.reset();
    if (this.measured.delayMs > BLOCKED_MS) this.tellBlocked(now);
    this.tell(this.overload.look(this.measured, now), this.measured);
    this.restartAfterLeak(now);
    this.tasks.forgetEnded();
  }

  private tell(change: OverloadChange | undefined, measured: Measured): void {
    if (change?.now === "refusing") {
      this.logger.warn(
        {
          "event.name": "app.overloaded",
          reason: change.reason,
          ...measured,
          runningTasks: this.tasks.groups(),
        },
        "The app is overloaded and refuses requests",
      );
      this.actions?.pauseJobs();
    } else if (change?.now === "accepting") {
      const { refusedRequests, durationSeconds } = change;
      this.logger.log(
        { "event.name": "app.recovered", refusedRequests, durationSeconds },
        "The app accepts requests again",
      );
      this.actions?.resumeJobs();
    }
  }

  private tellBlocked(now: number): void {
    if (now < this.nextBlockedLine) return;
    this.nextBlockedLine = now + BLOCKED_PAUSE_MS;
    this.logger.warn(
      {
        "event.name": "app.blocked",
        delayMs: this.measured.delayMs,
        runningTasks: this.tasks.groups(),
      },
      "A long calculation stopped everything else",
    );
  }

  /** Memory that stays full without load is a mistake in the code. A new start helps until it is found (PROD-LOAD-05b). */
  private restartAfterLeak(now: number): void {
    const { memoryPercent, openRequests } = this.measured;
    // While the app refuses, the limit is the lower one.
    if (!this.overload.refusing || memoryPercent < this.overload.memoryLimit) {
      this.memoryFullSince = undefined;
      return;
    }
    this.memoryFullSince ??= now;
    const durationSeconds = Math.round((now - this.memoryFullSince) / 1000);
    if (
      durationSeconds < this.settings.leakSeconds ||
      openRequests >= LEAK_REQUESTS
    )
      return;
    this.logger.error(
      { "event.name": "app.memory_leak", memoryPercent, durationSeconds },
      "The memory stays full without load, so the app restarts",
    );
    this.actions?.restart();
  }
}
