import 'reflect-metadata';
import { type DynamicModule, Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { Logger } from 'nestjs-pino';
import { loggerModule } from './app.module.js';
import { AuthSupportModule } from './auth/auth-setup.module.js';
import { CallsCoreModule } from './calls/calls-core.module.js';
import { type Env, loadEnv } from './config/env.js';
import { loadDotenv } from './config/load-dotenv.js';
import { ConversationsModule } from './conversations/conversations.module.js';
import { InfraModule } from './infra/infra.module.js';
import {
  CallsProcessor,
  MailProcessor,
  MaintenanceProcessor,
  PushProcessor,
  RecordingsProcessor,
} from './worker/processors.js';

/** The `worker` process: BullMQ consumers only, no HTTP. Run M replicas. */
@Module({})
class WorkerModule {
  static forRoot(env: Env): DynamicModule {
    return {
      module: WorkerModule,
      imports: [loggerModule(env), InfraModule.forRoot(env), AuthSupportModule, ConversationsModule, CallsCoreModule],
      providers: [MailProcessor, PushProcessor, CallsProcessor, MaintenanceProcessor, RecordingsProcessor],
    };
  }
}

async function bootstrap() {
  loadDotenv();
  const env = loadEnv();
  const app = await NestFactory.createApplicationContext(WorkerModule.forRoot(env), { bufferLogs: true });
  app.useLogger(app.get(Logger));
  app.enableShutdownHooks();
  app.get(Logger).log('worker started');
}

void bootstrap();
