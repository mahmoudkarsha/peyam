import { Controller, Get, Inject, Module } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { HealthCheck, HealthCheckService, HealthIndicatorService, TerminusModule } from '@nestjs/terminus';
import { AllowAnonymous } from '@thallesp/nestjs-better-auth';
import type { Redis } from 'ioredis';
import type { MongoClient } from 'mongodb';
import { StorageService } from '../infra/storage.service.js';
import { MONGO_CLIENT, REDIS } from '../infra/tokens.js';

@ApiTags('health')
@Controller('health')
@AllowAnonymous()
class HealthController {
  constructor(
    private readonly health: HealthCheckService,
    private readonly indicator: HealthIndicatorService,
    @Inject(MONGO_CLIENT) private readonly mongo: MongoClient,
    @Inject(REDIS) private readonly redis: Redis,
    private readonly storage: StorageService,
  ) {}

  private async probe(key: string, fn: () => Promise<unknown>) {
    const i = this.indicator.check(key);
    try {
      await fn();
      return i.up();
    } catch (err) {
      return i.down({ message: (err as Error).message });
    }
  }

  /** Liveness: the process is up. */
  @Get('live')
  live() {
    return { status: 'ok' };
  }

  /** Readiness: dependencies reachable; load balancers route traffic only when this is OK. */
  @Get('ready')
  @HealthCheck()
  ready() {
    return this.health.check([
      () => this.probe('mongo', () => this.mongo.db().command({ ping: 1 })),
      () => this.probe('redis', () => this.redis.ping()),
      () => this.probe('s3', () => this.storage.ping()),
    ]);
  }
}

@Module({ imports: [TerminusModule], controllers: [HealthController] })
export class HealthModule {}
