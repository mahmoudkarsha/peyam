import { type DynamicModule, Module } from '@nestjs/common';
import { LoggerModule } from 'nestjs-pino';
import { randomUUID } from 'node:crypto';
import { AuthSetupModule } from './auth/auth-setup.module.js';
import type { Env } from './config/env.js';
import { ConversationsModule } from './conversations/conversations.module.js';
import { FilesModule } from './files/files.module.js';
import { HealthModule } from './health/health.module.js';
import { InfraModule } from './infra/infra.module.js';
import { OrgsModule } from './orgs/orgs.module.js';
import { PlatformModule } from './platform/platform.module.js';
import { PushModule } from './push/push.module.js';
import { RealtimeModule } from './realtime/realtime.module.js';

export function loggerModule(env: Env) {
  return LoggerModule.forRoot({
    pinoHttp: {
      level: env.LOG_LEVEL,
      genReqId: (req) => (req.headers['x-request-id'] as string) ?? randomUUID(),
      redact: ['req.headers.cookie', 'req.headers.authorization'],
      autoLogging: { ignore: (req) => req.url?.startsWith('/api/health') ?? false },
    },
  });
}

/** The `api` process: REST + Better Auth + Socket.IO gateway. Stateless; run N replicas. */
@Module({})
export class AppModule {
  static forRoot(env: Env): DynamicModule {
    return {
      module: AppModule,
      imports: [
        loggerModule(env),
        InfraModule.forRoot(env),
        AuthSetupModule,
        HealthModule,
        OrgsModule,
        ConversationsModule,
        FilesModule,
        PushModule,
        PlatformModule,
        RealtimeModule,
      ],
    };
  }
}
