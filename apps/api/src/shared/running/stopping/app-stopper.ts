import { setTimeout as sleep } from "node:timers/promises";
import { type INestApplication, Logger } from "@nestjs/common";
import type { RunningJobs } from "../jobs/running-jobs.js";
import type { OverloadWatcher } from "../overload/overload-watcher.js";
import type { RequestGate } from "../requests/request-gate.js";
import type { RunningSettings } from "../running-settings.js";
import type { RunningTasks } from "../running-tasks.js";
import { flushTelemetry } from "./flush-telemetry.js";
import type { StopSignal } from "./stop-signal.js";

/** Together with the 20 seconds before, they stay below Docker's 30 (PROD-STOP-02). */
const CLOSE_MS = 4000;
const FLUSH_MS = 3000;

/** The parts that stop. */
export interface StoppingParts {
  tasks: RunningTasks;
  gate: RequestGate;
  jobs: RunningJobs;
  watcher: OverloadWatcher;
  stopSignal: StopSignal;
}

/** Ends the app in the right order (PROD-STOP-01). It replaces NestJS's `enableShutdownHooks()`, which doesn't know the order. */
export class AppStopper {
  private readonly logger = new Logger(AppStopper.name);
  private readonly settings: RunningSettings;
  private readonly parts: StoppingParts;
  private stopping?: Promise<void>;

  constructor(settings: RunningSettings, parts: StoppingParts) {
    this.settings = settings;
    this.parts = parts;
  }

  /** Stops the app when Docker asks for it, or Ctrl+C. */
  listen(app: INestApplication): void {
    for (const signal of ["SIGTERM", "SIGINT"] as const)
      process.on(signal, () => void this.stop(app, 0));
  }

  /** Never returns: the process ends with `exitCode`. Asking a second time changes nothing. */
  async stop(app: INestApplication, exitCode: number): Promise<void> {
    this.stopping ??= this.stopNow(app, exitCode);
    await this.stopping;
  }

  private async stopNow(
    app: INestApplication,
    exitCode: number,
  ): Promise<void> {
    const { tasks, gate, jobs, watcher, stopSignal } = this.parts;
    this.logger.log("The app stops");
    watcher.stop();
    gate.close();
    stopSignal.send();
    jobs.pause();
    if (!(await tasks.finished(this.settings.stopTimeoutSeconds * 1000))) {
      tasks.forgetEnded();
      this.logger.warn(
        {
          "event.name": "app.stop_incomplete",
          openRequests: tasks.openRequests,
          runningTasks: tasks.groups(),
        },
        "Some work took too long, and is ended",
      );
      gate.cutOff();
    }
    // Closes the databases and other services: the modules do that in their shutdown hooks.
    await this.atMost(
      CLOSE_MS,
      app.close(),
      "The connections couldn't be closed",
    );
    await this.atMost(
      FLUSH_MS,
      flushTelemetry(),
      "The last telemetry couldn't be sent",
    );
    process.exit(exitCode);
  }

  private async atMost(
    timeoutMs: number,
    work: Promise<void>,
    failure: string,
  ): Promise<void> {
    const tooLate = sleep(timeoutMs, undefined, { ref: true }).then(() => {
      throw new Error("It took too long");
    });
    await Promise.race([work, tooLate]).catch((error: unknown) => {
      this.logger.warn({ err: error }, failure);
    });
  }
}
