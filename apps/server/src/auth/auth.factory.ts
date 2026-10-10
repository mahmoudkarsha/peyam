import { betterAuth } from 'better-auth';
import { mongodbAdapter } from 'better-auth/adapters/mongodb';
import { admin, bearer, organization } from 'better-auth/plugins';
import type { Redis } from 'ioredis';
import type { MongoClient } from 'mongodb';
import type { Env } from '../config/env.js';
import type { MailMessage } from '../infra/mail.service.js';
import { renderMail } from '../infra/mail-templates.js';
import { ac, orgRoles } from './access.js';
import { oid } from './auth-db.service.js';

export interface AuthDeps {
  env: Env;
  mongo: MongoClient;
  redis: Redis;
  enqueueMail: (msg: MailMessage) => Promise<void>;
  /** Creates an unguessable token for an invitation and returns the web URL. */
  invitationUrl: (invitationId: string, expiresAt: Date) => Promise<string>;
}

export const AUTH_BASE_PATH = '/api/auth';

/**
 * Better Auth instance. Stateless across replicas: sessions live in Mongo (source of
 * truth) and are cached in Redis via secondaryStorage; rate limits are counted in Redis.
 * Session/user database hooks are implemented as Nest providers (see auth.hooks.ts).
 */
export function createAuth(deps: AuthDeps) {
  const { env, mongo, redis } = deps;
  const db = mongo.db();

  return betterAuth({
    appName: 'Messenger',
    baseURL: env.BETTER_AUTH_URL,
    basePath: AUTH_BASE_PATH,
    secret: env.BETTER_AUTH_SECRET,
    trustedOrigins: [env.APP_URL, ...env.TRUSTED_ORIGINS],
    database: mongodbAdapter(db, { client: mongo }),

    secondaryStorage: {
      get: (key) => redis.get(`ba:${key}`),
      getAndDelete: (key) => redis.getdel(`ba:${key}`),
      increment: async (key, ttl) => {
        const k = `ba:${key}`;
        const [[, value]] = (await redis
          .multi()
          .incr(k)
          .exec()) as [[Error | null, number]];
        if (value === 1) await redis.expire(k, ttl);
        return value;
      },
      set: async (key, value, ttl) => {
        if (ttl) await redis.set(`ba:${key}`, value, 'EX', ttl);
        else await redis.set(`ba:${key}`, value);
      },
      delete: async (key) => {
        await redis.del(`ba:${key}`);
      },
    },

    session: {
      // Keep sessions in Mongo too so they can be listed and revoked by admins.
      storeSessionInDatabase: true,
      expiresIn: 60 * 60 * 24 * 30,
      updateAge: 60 * 60 * 24,
    },

    rateLimit: {
      enabled: env.NODE_ENV !== 'test',
      storage: 'secondary-storage',
      window: 60,
      max: 120,
      customRules: {
        '/sign-in/email': { window: 60, max: env.AUTH_SIGNIN_LIMIT_PER_MIN },
        '/request-password-reset': { window: 300, max: 5 },
      },
    },

    user: {
      additionalFields: {
        locale: { type: 'string', required: false, defaultValue: 'ku', input: true },
      },
    },

    emailAndPassword: {
      enabled: true,
      // SaaS onboarding: accounts are created by the platform admin or by invitation only.
      disableSignUp: true,
      minPasswordLength: 8,
      maxPasswordLength: 128,
      resetPasswordTokenExpiresIn: 60 * 60 * 24,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: async ({ user, url }) => {
        const hasPassword = await db
          .collection('account')
          .findOne({ userId: oid(user.id), providerId: 'credential' });
        const locale = (user as { locale?: string }).locale;
        await deps.enqueueMail(
          renderMail(hasPassword ? 'resetPassword' : 'ownerWelcome', locale, user.email, {
            url,
            org: 'Messenger',
          }),
        );
      },
    },

    // Populated by Nest providers decorated with @DatabaseHook (see auth.hooks.ts).
    databaseHooks: {},

    plugins: [
      organization({
        ac,
        roles: orgRoles,
        allowUserToCreateOrganization: false,
        creatorRole: 'owner',
        invitationExpiresIn: 60 * 60 * 24 * 7,
        cancelPendingInvitationsOnReInvite: true,
        sendInvitationEmail: async ({ id, email, organization: org, inviter, invitation }) => {
          const url = await deps.invitationUrl(id, new Date(invitation.expiresAt));
          const locale = (inviter.user as { locale?: string }).locale;
          await deps.enqueueMail(
            renderMail('invitation', locale, email, {
              url,
              org: org.name,
              inviter: inviter.user.name,
            }),
          );
        },
      }),
      admin({ defaultRole: 'user', adminRoles: ['admin'] }),
      bearer(),
    ],

    advanced: {
      cookiePrefix: 'messenger',
      useSecureCookies: env.APP_URL.startsWith('https://'),
      ipAddress: { ipAddressHeaders: ['x-forwarded-for', 'x-real-ip'] },
    },
  });
}

export type Auth = ReturnType<typeof createAuth>;
