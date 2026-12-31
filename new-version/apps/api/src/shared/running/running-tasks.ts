import { AsyncLocalStorage } from "node:async_hooks";
import { setTimeout as sleep } from "node:timers/promises";

/** One request or job that is being worked on. */
export interface RunningTask {
  readonly kind: "request" | "job";
  /** `GET /v1/orders/{id}`, or `export-orders`. Never a real address, an ID or other contents. */
  readonly name: string;
  /** When it started, as `performance.now()`. */
  readonly startedAt: number;
}

/** Tasks with the same name, as they are in the log (PROD-HEAVY-05b). */
export interface TaskGroup {
  name: string;
  count: number;
  oldestSeconds: number;
}

const LARGEST_LIST = 20;
/** Only these can have blocked the app, so only these are remembered for a moment after their end. */
const REMEMBERED_MS = 500;
const CHECK_EMPTY_MS = 50;

/** The list of what the app is doing now (PROD-HEAVY-05). */
export class RunningTasks {
  private readonly tasks = new Set<RunningTask>();
  private readonly context = new AsyncLocalStorage<RunningTask>();
  /** Long tasks that ended since the last look, with how long they took. */
  private ended: { task: RunningTask; tookMs: number }[] = [];
  private requests = 0;

  /** How many requests are open now. */
  get openRequests(): number {
    return this.requests;
  }

  /** The request or job that the calling code works for, if there is one. */
  get current(): RunningTask | undefined {
    return this.context.getStore();
  }

  start(task: RunningTask): void {
    this.tasks.add(task);
    if (task.kind === "request") this.requests += 1;
  }

  /** Takes it off the list, and returns how many milliseconds it took. */
  end(task: RunningTask): number {
    const tookMs = performance.now() - task.startedAt;
    if (!this.tasks.delete(task)) return tookMs;
    if (task.kind === "request") this.requests -= 1;
    if (tookMs >= REMEMBERED_MS) this.ended.push({ task, tookMs });
    return tookMs;
  }

  /** Runs `work` so that everything it calls finds the task in `current`. */
  within<Result>(task: RunningTask, work: () => Result): Result {
    return this.context.run(task, work);
  }

  /**
   * What is running, grouped by name, with the oldest first. Long tasks that have just ended are still in it: code that
   * blocks the app is always finished before anything else, such as this list, gets its turn.
   */
  groups(): TaskGroup[] {
    const now = performance.now();
    const running = [...this.tasks].map((task) => ({
      task,
      tookMs: now - task.startedAt,
    }));
    const groups = new Map<string, { count: number; oldestMs: number }>();
    for (const { task, tookMs } of [...running, ...this.ended]) {
      const name = task.kind === "job" ? `job ${task.name}` : task.name;
      const group = groups.get(name) ?? { count: 0, oldestMs: 0 };
      groups.set(name, {
        count: group.count + 1,
        oldestMs: Math.max(group.oldestMs, tookMs),
      });
    }
    return [...groups]
      .sort(([, one], [, other]) => other.oldestMs - one.oldestMs)
      .slice(0, LARGEST_LIST)
      .map(([name, { count, oldestMs }]) => ({
        name,
        count,
        oldestSeconds: Math.round(oldestMs / 1000),
      }));
  }

  /** Called after each look at the app, so that `groups` has only what ended since then. */
  forgetEnded(): void {
    this.ended = [];
  }

  /** Waits until nothing runs any more. False when that takes too long. */
  async finished(timeoutMs: number): Promise<boolean> {
    const deadline = performance.now() + timeoutMs;
    while (this.tasks.size > 0 && performance.now() < deadline)
      await sleep(CHECK_EMPTY_MS);
    return this.tasks.size === 0;
  }
}
