import type { Server } from "node:http";
import {
  type DynamicModule,
  type INestApplication,
  Module,
} from "@nestjs/common";
import { RunningJobs } from "./jobs/running-jobs.js";
import { OverloadWatcher } from "./overload/overload-watcher.js";
import { RequestGate } from "./requests/request-gate.js";
import { noteFastifyRoutes } from "./requests/route-name.js";
import { LargeResults } from "./results/large-results.js";
import type { RunningSettings } from "./running-settings.js";
import { RunningTasks } from "./running-tasks.js";
import { AppStopper } from "./stopping/app-stopper.js";
import { StopSignal } from "./stopping/stop-signal.js";

/** Imported once, in the app's root module. Features can then inject `RunningJobs`, `LargeResults` and `StopSignal`. */
@Module({})
export class RunningModule {
  static forRoot(settings: RunningSettings): DynamicModule {
    const tasks = new RunningTasks();
    const jobs = new RunningJobs(settings, tasks);
    const watcher = new OverloadWatcher(settings, tasks);
    const gate = new RequestGate(settings, tasks, watcher);
    const stopSignal = new StopSignal();
    const stopper = new AppStopper(settings, {
      tasks,
      gate,
      jobs,
      watcher,
      stopSignal,
    });
    return {
      module: RunningModule,
      global: true,
      providers: [
        { provide: RunningTasks, useValue: tasks },
        { provide: RunningJobs, useValue: jobs },
        { provide: LargeResults, useValue: new LargeResults(settings, tasks) },
        { provide: OverloadWatcher, useValue: watcher },
        { provide: RequestGate, useValue: gate },
        { provide: AppStopper, useValue: stopper },
        { provide: StopSignal, useValue: stopSignal },
      ],
      exports: [RunningJobs, LargeResults, StopSignal],
    };
  }
}

/**
 * Lets the app refuse requests when it has too much to do, and stop cleanly. Called once in `main.ts`, before
 * `app.listen()`, and instead of `app.enableShutdownHooks()`. Tests don't need it.
 */
export function protectApp(app: INestApplication): void {
  const server = app.getHttpServer() as Server;
  const stopper = app.get(AppStopper);
  const jobs = app.get(RunningJobs);
  noteFastifyRoutes(app);
  app.get(RequestGate).install(server);
  stopper.listen(app);
  server.once("listening", () => {
    app.get(OverloadWatcher).start({
      pauseJobs: () => {
        jobs.pause();
      },
      resumeJobs: () => {
        jobs.resume();
      },
      restart: () => void stopper.stop(app, 1),
    });
  });
}
