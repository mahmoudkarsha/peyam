import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { Logger } from 'nestjs-pino';
import { AppModule } from './app.module.js';
import { HttpExceptionFilter } from './common/http-exception.filter.js';
import { loadEnv } from './config/env.js';
import { loadDotenv } from './config/load-dotenv.js';
import { RedisIoAdapter } from './realtime/redis-io.adapter.js';

export function buildOpenApiConfig() {
  return new DocumentBuilder()
    .setTitle('Messenger API')
    .setDescription(
      'REST API of Messenger. Authentication endpoints live under /api/auth (Better Auth). ' +
        'Web clients use session cookies; mobile clients send `Authorization: Bearer <token>`.',
    )
    .setVersion('1.0')
    .addBearerAuth()
    .addCookieAuth('messenger.session_token')
    .build();
}

async function bootstrap() {
  loadDotenv();
  const env = loadEnv();

  // bodyParser is re-added by the Better Auth module for non-auth routes.
  const app = await NestFactory.create<NestExpressApplication>(AppModule.forRoot(env), {
    bodyParser: false,
    bufferLogs: true,
  });
  app.useLogger(app.get(Logger));
  app.set('trust proxy', true);
  app.disable('x-powered-by');
  app.use(helmet({ contentSecurityPolicy: false, crossOriginResourcePolicy: false }));
  app.setGlobalPrefix('api');
  app.useGlobalFilters(new HttpExceptionFilter());
  app.useWebSocketAdapter(new RedisIoAdapter(app, env));
  app.enableShutdownHooks();

  if (env.NODE_ENV !== 'production') {
    app.enableCors({ origin: [env.APP_URL, ...env.TRUSTED_ORIGINS], credentials: true });
    SwaggerModule.setup('api/docs', app, () => SwaggerModule.createDocument(app, buildOpenApiConfig()));
  }

  await app.listen(env.PORT, '0.0.0.0');
  app.get(Logger).log(`api listening on :${env.PORT}`);
}

void bootstrap();
