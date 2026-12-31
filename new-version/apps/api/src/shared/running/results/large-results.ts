import { Logger } from "@nestjs/common";
import type { RunningSettings } from "../running-settings.js";
import type { RunningTask, RunningTasks } from "../running-tasks.js";

/** Logs queries that gave the app too many rows: somewhere a page size was forgotten (PROD-HEAVY-04). */
export class LargeResults {
  private readonly logger = new Logger(LargeResults.name);
  private readonly settings: RunningSettings;
  private readonly tasks: RunningTasks;

  constructor(settings: RunningSettings, tasks: RunningTasks) {
    this.settings = settings;
    this.tasks = tasks;
  }

  /** Called when a query starts. The function it returns takes the number of rows. */
  watch(): (rows: number) => void {
    const task = this.tasks.current;
    return (rows) => {
      if (rows <= this.settings.heavyResultRows) return;
      this.logger.warn(
        { "event.name": "result.large", rows, ...nameOf(task) },
        "A query gave very many rows",
      );
    };
  }
}

function nameOf(task: RunningTask | undefined): {
  route?: string;
  job?: string;
} {
  if (task === undefined) return {};
  return task.kind === "job" ? { job: task.name } : { route: task.name };
}
