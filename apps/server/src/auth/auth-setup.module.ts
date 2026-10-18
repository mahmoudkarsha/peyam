import { Global, Module } from '@nestjs/common';
import { AuthModule } from '@thallesp/nestjs-better-auth';
import type { Redis } from 'ioredis';
import type { MongoClient } from 'mongodb';
import { ENV, type Env } from '../config/env.js';
import { MailProducer } from '../infra/infra.module.js';
import { MONGO_CLIENT, REDIS } from '../infra/tokens.js';
import { MemberProfilesService } from '../orgs/member-profiles.service.js';
import { OrgSettingsService } from '../orgs/org-settings.service.js';
import { AuthDbService } from './auth-db.service.js';
import { createAuth } from './auth.factory.js';
import { AuthHooks } from './auth.hooks.js';
import { InviteTokensService } from './invite-tokens.service.js';
import { OrgGuard, PlatformAdminGuard } from './org-context.js';

@Global()
@Module({
  providers: [
    AuthDbService,
    InviteTokensService,
    OrgSettingsService,
    MemberProfilesService,
    OrgGuard,
    PlatformAdminGuard,
  ],
  exports: [
    AuthDbService,
    InviteTokensService,
    OrgSettingsService,
    MemberProfilesService,
    OrgGuard,
    PlatformAdminGuard,
  ],
})
export class AuthSupportModule {}

/**
 * Better Auth mounted at /api/auth via @thallesp/nestjs-better-auth. Its AuthGuard is global:
 * every route requires a session unless marked @AllowAnonymous().
 */
@Global()
@Module({
  imports: [
    AuthSupportModule,
    AuthModule.forRootAsync({
      isGlobal: true,
      imports: [AuthSupportModule],
      inject: [ENV, MONGO_CLIENT, REDIS, MailProducer, InviteTokensService],
      useFactory: (
        env: Env,
        mongo: MongoClient,
        redis: Redis,
        mail: MailProducer,
        inviteTokens: InviteTokensService,
      ) => ({
        auth: createAuth({
          env,
          mongo,
          redis,
          enqueueMail: (msg) => mail.enqueue(msg),
          invitationUrl: (id, expiresAt) => inviteTokens.createUrl(id, expiresAt),
        }),
        // CORS is configured in main.ts (dev only; prod is same-origin behind Caddy).
        disableTrustedOriginsCors: true,
        // rawBody: signed webhooks (LiveKit) verify the exact bytes.
        bodyParser: { json: { limit: '1mb' }, urlencoded: { limit: '1mb', extended: true }, rawBody: true },
      }),
    }),
  ],
  providers: [AuthHooks],
  exports: [AuthHooks],
})
export class AuthSetupModule {}
