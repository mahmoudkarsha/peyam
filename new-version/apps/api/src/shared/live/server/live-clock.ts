import {
  type BeforeApplicationShutdown,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnModuleInit,
} from "@nestjs/common";
import { RunningJobs } from "@/shared/running/jobs/running-jobs.js";
import { StopSignal } from "@/shared/running/stopping/stop-signal.js";
import { traced } from "@/shared/telemetry/traced.js";
import { ConnectionRegister } from "../connections/connection-register.js";
import { LiveConnections } from "../connections/live-connections.js";
import { LiveTimes } from "../live-times.js";
import { LiveRelay } from "../relay/live-relay.js";

/** What a copy of the app does for its live connections again and again, and when it stops. */
@Injectable()
export class LiveClock
  implements OnModuleInit, OnApplicationBootstrap, BeforeApplicationShutdown
{
  private readonly logger = new Logger(LiveClock.name);
  private readonly timers: NodeJS.Timeout[] = [];
  /** How many beats in a row reached Redis. */
  private beats = 0;
  private lastBeatAt = 0;
  private isBusy = false;

  // oxlint-disable-next-line max-params -- Nest gives each by itself
  constructor(
    private readonly connections: LiveConnections,
    private readonly register: ConnectionRegister,
    private readonly relay: LiveRelay,
    private readonly times: LiveTimes,
    private readonly jobs: RunningJobs,
    private readonly stopSignal: StopSignal,
  ) {}

  onModuleInit(): void {
    this.stopSignal.signal.addEventListener("abort", () => {
      // A job, so that the stopping app waits for it.
      const job = { name: "end-live-connections", id: "stop", attempt: 1 };
      void this.jobs.run(job, async () =>
        this.connections.endAll("SERVER_STOPPING"),
      );
    });
  }

  onApplicationBootstrap(): void {
    // Only now: a slow start is no time without Redis.
    this.lastBeatAt = performance.now();
    this.timers.push(
      setInterval(() => void this.beat(), this.times.beatMs),
      setInterval(() => void this.check(), this.times.checkMs),
    );
    for (const timer of this.timers) timer.unref();
  }

  beforeApplicationShutdown(): void {
    for (const timer of this.timers) clearInterval(timer);
  }

  /** Says which connections live, and finds those of a copy that died. */
  private async beat(): Promise<void> {
    if (this.isBusy) return;
    this.isBusy = true;
    try {
      await this.register.beat(this.connections.all());
      this.beats += 1;
      await this.catchUp();
      // After Redis was away, every copy says first who lives. Otherwise its people would be offline for a moment.
      if (this.beats > 1) await this.register.sweep();
      await this.relay.forgetOld();
    } catch (error) {
      this.beats = 0;
      this.logger.warn({ err: error }, "live connections wait for Redis");
    } finally {
      this.isBusy = false;
    }
  }

  /** Lets clients connect again that missed something: when we couldn't send it, or when this copy couldn't read it for too long. */
  private async catchUp(): Promise<void> {
    const wasAwayMs = performance.now() - this.lastBeatAt;
    this.lastBeatAt = performance.now();
    if (wasAwayMs > this.times.beatMs + this.times.aliveMs)
      this.connections.obey({ kind: "RECONNECT", organizationIds: "ALL" });
    await this.relay.recover();
  }

  private async check(): Promise<void> {
    await traced("live.check", async () => this.connections.checkAll());
  }
}
