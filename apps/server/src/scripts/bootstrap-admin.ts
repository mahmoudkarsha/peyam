/**
 * Creates (or promotes) the platform admin.
 *
 *   npm run bootstrap-admin -w @messenger/server                # emails a set-password link
 *   npm run bootstrap-admin -w @messenger/server -- --password <pw>   # dev: set password directly
 *
 * Email defaults to PLATFORM_ADMIN_EMAIL; override with --email.
 */
import 'reflect-metadata';
import { Redis } from 'ioredis';
import { MongoClient } from 'mongodb';
import { createAuth } from '../auth/auth.factory.js';
import { loadEnv } from '../config/env.js';
import { loadDotenv } from '../config/load-dotenv.js';
import { MailService } from '../infra/mail.service.js';

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

async function main() {
  loadDotenv();
  const env = loadEnv();
  const email = (arg('email') ?? env.PLATFORM_ADMIN_EMAIL)?.toLowerCase();
  if (!email) throw new Error('Set PLATFORM_ADMIN_EMAIL or pass --email');
  const password = arg('password');

  const mongo = await new MongoClient(env.MONGO_URI).connect();
  const redis = new Redis(env.REDIS_URL);
  const mail = new MailService(env);
  const auth = createAuth({
    env,
    mongo,
    redis,
    enqueueMail: (m) => mail.send(m),
    invitationUrl: async () => env.APP_URL,
  });
  const ctx = await auth.$context;

  let user = await ctx.internalAdapter.findUserByEmail(email).then((r) => r?.user ?? null);
  if (!user) {
    user = await ctx.internalAdapter.createUser(
      { email, name: env.PLATFORM_ADMIN_NAME, emailVerified: true, role: 'admin' },
      { method: 'admin' },
    );
    console.log(`Created platform admin ${email}`);
  } else {
    await ctx.internalAdapter.updateUser(user.id, { role: 'admin' });
    console.log(`Promoted ${email} to platform admin`);
  }

  if (password) {
    const hash = await ctx.password.hash(password);
    if (await ctx.internalAdapter.findCredentialAccount(user.id)) {
      await ctx.internalAdapter.updatePassword(user.id, hash);
    } else {
      await ctx.internalAdapter.createAccount({ userId: user.id, providerId: 'credential', accountId: user.id, password: hash });
    }
    console.log('Password set.');
  } else {
    await auth.api.requestPasswordReset({ body: { email, redirectTo: `${env.APP_URL}/reset-password` } });
    console.log(`A set-password email was sent to ${email}.`);
  }

  await redis.quit();
  await mongo.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
