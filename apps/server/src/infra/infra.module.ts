import { BullModule, InjectQueue } from '@nestjs/bullmq';
import { Global, Inject, Injectable, Module, type OnApplicationShutdown } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import type { Queue } from 'bullmq';
import { Redis } from 'ioredis';
import { MongoClient } from 'mongodb';
import { ENV, type Env } from '../config/env.js';
import { MODEL_DEFINITIONS } from '../db/schemas.js';
import { RateLimitService } from '../common/rate-limit.service.js';
import { PresenceService } from '../presence/presence.service.js';
import { RealtimeService } from '../realtime/realtime.service.js';
import type { MailMessage } from './mail.service.js';
import { FcmService } from './fcm.service.js';
import { StorageService } from './storage.service.js';
import { MONGO_CLIENT, QUEUES, REDIS } from './tokens.js';
import { LiveKitService } from '../calls/livekit/livekit.service.js';

@Injectable()
export class MailProducer {
  constructor(@InjectQueue(QUEUES.mail) private readonly queue: Queue) {}

  async enqueue(msg: MailMessage): Promise<void> {
    await this.queue.add('send', msg, {
      attempts: 8,
      backoff: { type: 'exponential', delay: 5_000 },
      removeOnComplete: 1000,
      removeOnFail: 5000,
    });
  }
}

@Injectable()
class ConnectionsShutdown implements OnApplicationShutdown {
  constructor(
    @Inject(REDIS) private readonly redis: Redis,
    @Inject(MONGO_CLIENT) private readonly mongo: MongoClient,
  ) {}

  async onApplicationShutdown(): Promise<void> {
    await Promise.allSettled([this.redis.quit(), this.mongo.close()]);
  }
}

/**
 * Shared infrastructure for both the api and worker processes:
 * env, Mongo (mongoose + native client for Better Auth), Redis, BullMQ, S3, realtime emitter.
 */
@Global()
@Module({})
export class InfraModule {
  static forRoot(env: Env) {
    const bullConnection = () => {
      const url = new URL(env.REDIS_URL);
      return {
        host: url.hostname,
        port: Number(url.port || 6379),
        username: url.username || undefined,
        password: url.password || undefined,
        db: url.pathname.length > 1 ? Number(url.pathname.slice(1)) : undefined,
        tls: url.protocol === 'rediss:' ? {} : undefined,
        maxRetriesPerRequest: null,
      };
    };

    return {
      module: InfraModule,
      imports: [
        MongooseModule.forRoot(env.MONGO_URI, { autoIndex: true }),
        MongooseModule.forFeature(MODEL_DEFINITIONS),
        BullModule.forRoot({ connection: bullConnection(), prefix: 'messenger' }),
        BullModule.registerQueue(...Object.values(QUEUES).map((name) => ({ name }))),
      ],
      providers: [
        { provide: ENV, useValue: env },
        {
          provide: MONGO_CLIENT,
          useFactory: async () => {
            const client = new MongoClient(env.MONGO_URI);
            await client.connect();
            return client;
          },
        },
        {
          provide: REDIS,
          useFactory: () => new Redis(env.REDIS_URL, { maxRetriesPerRequest: null }),
        },
        StorageService,
        FcmService,
        RealtimeService,
        PresenceService,
        RateLimitService,
        MailProducer,
        LiveKitService,
        ConnectionsShutdown,
      ],
      exports: [
        ENV,
        MONGO_CLIENT,
        REDIS,
        StorageService,
        FcmService,
        RealtimeService,
        PresenceService,
        RateLimitService,
        MailProducer,
        LiveKitService,
        MongooseModule,
        BullModule,
      ],
    };
  }
}
