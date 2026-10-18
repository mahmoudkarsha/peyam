import { z } from 'zod';

const bool = z
  .union([z.boolean(), z.string()])
  .transform((v) => (typeof v === 'boolean' ? v : ['1', 'true', 'yes', 'on'].includes(v.toLowerCase())));

const csv = z
  .string()
  .default('')
  .transform((v) =>
    v
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
  );

/** Optional URL; an empty string (compose `${VAR:-}`) counts as unset. */
const optionalUrl = z.preprocess((v) => (v === '' ? undefined : v), z.string().url().optional());
const optionalString = z.preprocess((v) => (v === '' ? undefined : v), z.string().optional());

export const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().default(3000),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),

  APP_DOMAIN: z.string().default('localhost'),
  APP_URL: z.string().url(),
  BETTER_AUTH_URL: z.string().url(),
  BETTER_AUTH_SECRET: z.string().min(32, 'BETTER_AUTH_SECRET must be at least 32 chars'),
  /** Extra origins allowed to call the API (e.g. Flutter dev, admin tools). */
  TRUSTED_ORIGINS: csv,

  MONGO_URI: z.string().min(1),
  REDIS_URL: z.string().min(1),

  S3_ENDPOINT: z.string().url().optional(),
  S3_REGION: z.string().default('us-east-1'),
  S3_BUCKET: z.string().min(1),
  S3_ACCESS_KEY: z.string().min(1),
  S3_SECRET_KEY: z.string().min(1),
  S3_FORCE_PATH_STYLE: bool.default(true),

  SMTP_HOST: z.string().min(1),
  SMTP_PORT: z.coerce.number().int().default(587),
  SMTP_SECURE: bool.default(false),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  SMTP_FROM: z.string().min(1),

  TURN_SECRET: z.string().default(''),
  TURN_REALM: z.string().default('localhost'),
  TURN_URLS: csv,
  STUN_URLS: csv,
  TURN_TTL_SECONDS: z.coerce.number().int().default(3600),

  /**
   * LiveKit SFU (group calls, recorded calls, moderation). Unset = SFU calls report
   * SFU_UNAVAILABLE and 1:1 P2P calls keep working.
   * LIVEKIT_URL is the internal API base (http://livekit:7880); LIVEKIT_PUBLIC_URL is what
   * clients connect to (wss://messenger.example.com; the SDK adds /rtc). Defaults to LIVEKIT_URL as ws(s).
   */
  LIVEKIT_URL: optionalUrl,
  LIVEKIT_PUBLIC_URL: optionalUrl,
  LIVEKIT_API_KEY: z.string().default(''),
  LIVEKIT_API_SECRET: z.string().default(''),
  /** LiveKit Egress is deployed (required before an owner can turn on call recording). */
  EGRESS_ENABLED: bool.default(false),
  /**
   * S3 endpoint and credentials Egress uploads recordings with (into S3_BUCKET). Default to
   * the S3_* values; set them when Egress reaches storage under another address (e.g. a
   * container hostname) or should use credentials limited to the recordings prefix.
   */
  EGRESS_S3_ENDPOINT: optionalUrl,
  EGRESS_S3_REGION: optionalString,
  EGRESS_S3_ACCESS_KEY: optionalString,
  EGRESS_S3_SECRET_KEY: optionalString,

  VAPID_PUBLIC_KEY: z.string().default(''),
  VAPID_PRIVATE_KEY: z.string().default(''),
  VAPID_SUBJECT: z.string().default('mailto:admin@localhost'),

  /** Firebase service account (JSON, or base64 of the JSON) for FCM push to mobile apps. */
  FCM_SERVICE_ACCOUNT: z.string().default(''),

  /** Sign-in attempts per IP per minute (Better Auth rate limit). */
  AUTH_SIGNIN_LIMIT_PER_MIN: z.coerce.number().int().min(1).default(10),

  DEFAULT_MAX_UPLOAD_MB: z.coerce.number().int().min(1).default(100),

  PLATFORM_ADMIN_EMAIL: z.string().email().optional(),
  PLATFORM_ADMIN_NAME: z.string().default('Platform Admin'),
});

export type Env = z.infer<typeof EnvSchema>;

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const parsed = EnvSchema.safeParse(source);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `  ${i.path.join('.')}: ${i.message}`).join('\n');
    throw new Error(`Invalid environment configuration:\n${issues}`);
  }
  return parsed.data;
}

export const ENV = Symbol('ENV');
