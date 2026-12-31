import {
  Controller,
  Get,
  HttpStatus,
  Inject,
  Logger,
  Res,
} from "@nestjs/common";
import { HealthCheckService, MikroOrmHealthIndicator } from "@nestjs/terminus";
import { SkipThrottle } from "@nestjs/throttler";
import type { Response } from "express";
import type { Redis } from "ioredis";
import { Public } from "@/shared/authentication/marks.js";
import { MEMORY_STORE } from "@/shared/memory/memory.module.js";

/** Says whether the app lives, and whether it can work (OBS-HEALTH-01). */
@Public()
@SkipThrottle()
@Controller("health")
export class HealthController {
  private readonly logger = new Logger(HealthController.name);

  constructor(
    private readonly health: HealthCheckService,
    private readonly database: MikroOrmHealthIndicator,
    @Inject(MEMORY_STORE) private readonly store: Redis,
  ) {}

  /** Checks nothing: the answer itself says that the process isn't stuck. */
  @Get("live")
  live(): { status: "UP" } {
    return { status: "UP" };
  }

  /** Checks the database, and the Redis that has the jobs and counters (DATA-MEM-02d). The cache may be away. */
  @Get("ready")
  async ready(
    @Res({ passthrough: true }) response: Response,
  ): Promise<{ status: "UP" | "DOWN" }> {
    const checks = await Promise.all([
      this.works("database", async () =>
        this.health.check([
          () => this.database.pingCheck("database").withTimeout(1000),
        ]),
      ),
      this.works("memory store", async () => this.store.ping()),
    ]);
    if (checks.every(Boolean)) return { status: "UP" };
    response.status(HttpStatus.SERVICE_UNAVAILABLE);
    return { status: "DOWN" };
  }

  private async works(
    what: string,
    check: () => Promise<unknown>,
  ): Promise<boolean> {
    try {
      await check();
      return true;
    } catch (error) {
      this.logger.warn({ err: error }, `readiness check failed: ${what}`);
      return false;
    }
  }
}
