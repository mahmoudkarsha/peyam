import { plainToInstance, Transform, Type } from "class-transformer";
import {
  IsBoolean,
  IsEmail,
  IsBooleanString,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsUrl,
  Matches,
  Max,
  Min,
  MinLength,
  ValidateIf,
  validateSync,
} from "class-validator";
import {
  type EncryptionKeys,
  readEncryptionKeys,
} from "@/shared/encryption/encryption-keys.js";
import { readFirebaseAccount } from "@/shared/push-keys/firebase-account.js";
import { isVapidPair } from "@/shared/push-keys/vapid-keys.js";

const WEB_ADDRESS = {
  require_tld: false,
  require_protocol: true,
  protocols: ["http", "https"],
};

/** An empty line in an env file, `MAIL_CATCHER=`, is the same as no line. */
const EmptyIsMissing = () =>
  Transform(({ value }: { value: unknown }) =>
    value === "" ? undefined : value,
  );

/** What belongs to the media server is only needed when it is on. */
const hasMediaServer = ({ LIVEKIT_PUBLIC_URL }: Env): boolean =>
  LIVEKIT_PUBLIC_URL !== undefined;

/** The environment variables of this backend. The app doesn't start when one is missing or wrong (SEC-SECRET-05). */
export class Env {
  /** Where the database is, with the login of the app. */
  @Matches(/^postgres(ql)?:\/\//)
  DATABASE_URL!: string;

  /** The most connections of this process to the database, without those of the login (TECH-DATA-01a). */
  @Type(() => Number)
  @IsInt()
  @Min(1)
  DATABASE_POOL_SIZE = 10;

  /** The most connections of each of the login's two pools. */
  @Type(() => Number)
  @IsInt()
  @Min(1)
  LOGIN_POOL_SIZE = 5;

  /** Redis for what may be lost (DATA-MEM-02). */
  @Matches(/^rediss?:\/\//)
  MEMORY_CACHE_URL!: string;

  /** Redis for jobs and counters, which writes to disk (DATA-MEM-02). */
  @Matches(/^rediss?:\/\//)
  MEMORY_STORE_URL!: string;

  @MinLength(32)
  BETTER_AUTH_SECRET!: string;

  /**
   * Only after `BETTER_AUTH_SECRET` was changed: `2:<newest>,1:<newer>`. The first one signs, and all of them and
   * `BETTER_AUTH_SECRET` still open what they locked, such as second factors.
   */
  @EmptyIsMissing()
  @IsOptional()
  @Matches(/^\d+:[^\s,]{32,}(,\d+:[^\s,]{32,})*$/)
  BETTER_AUTH_SECRETS?: string;

  /** Makes an account in the log unreadable (SEC-EVENT-02c). */
  @MinLength(32)
  SECURITY_EVENTS_KEY!: string;

  /** From `PII_KEYS` and `PII_KEY_CURRENT`: what stored secrets are encrypted with (SEC-PII-03b). */
  ENCRYPTION_KEYS!: EncryptionKeys;

  /** The backend's public address. */
  @IsUrl(WEB_ADDRESS)
  PUBLIC_URL!: string;

  /** The web app's address, without a slash at the end. Links in emails lead there. */
  @IsUrl(WEB_ADDRESS)
  WEB_ORIGIN!: string;

  /** The operations console's address, without a slash at the end. */
  @IsUrl(WEB_ADDRESS)
  OPERATIONS_CONSOLE_ORIGIN!: string;

  /** What the platform is called. People read it in emails and in the app for codes. */
  @IsNotEmpty()
  PLATFORM_NAME!: string;

  /** How a customer reaches us for a payment or a larger plan. Their owners and admins see both next to the plan. */
  @EmptyIsMissing()
  @IsOptional()
  @IsEmail()
  CONTACT_EMAIL?: string;

  @EmptyIsMissing()
  @IsOptional()
  @Matches(/^\+?[\d ()/-]{4,30}$/)
  CONTACT_PHONE?: string;

  /** Where the app reaches the file storage, and where browsers do: links are signed for that one (DEP-FILE-02). */
  @IsUrl(WEB_ADDRESS)
  S3_ENDPOINT!: string;

  @EmptyIsMissing()
  @IsOptional()
  @IsUrl(WEB_ADDRESS)
  S3_PUBLIC_ENDPOINT?: string;

  @IsNotEmpty()
  S3_REGION = "us-east-1";

  @IsNotEmpty()
  S3_BUCKET!: string;

  @IsNotEmpty()
  S3_ACCESS_KEY!: string;

  @IsNotEmpty()
  S3_SECRET_KEY!: string;

  /** The largest file that somebody can upload, in MiB: what the virus check takes. An organization can only choose less. ClamAV looks at no more than 400 MiB (`MaxScanSize` in the Compose files). */
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(400)
  MAX_UPLOAD_MIB = 100;

  /** What looks for viruses in uploaded files. `test` finds only a harmless test text, and a server refuses it (DEP-SCAN-05). */
  @IsIn(["clamav", "test"])
  FILE_SCAN: "clamav" | "test" = "clamav";

  /** Where ClamAV is. The app starts without it, and files wait until it answers (DEP-SCAN-03c). */
  @IsNotEmpty()
  CLAMAV_HOST = "clamav";

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(65_535)
  CLAMAV_PORT = 3310;

  /** Where browsers and phones reach LiveKit, the media server. Without it there are only calls between two people. */
  @EmptyIsMissing()
  @IsOptional()
  @IsUrl({ ...WEB_ADDRESS, protocols: ["http", "https"] })
  LIVEKIT_PUBLIC_URL?: string;

  /** Whether LiveKit has its recorder, Egress. Without it, no organization can switch recording on. */
  @Transform(
    ({ value }: { value: unknown }) => value === true || value === "true",
  )
  @IsBoolean()
  RECORDING_ENABLED = false;

  /** What this server proves itself with to the push services of browsers: a pair of keys. Without them, browsers get no notifications. */
  @EmptyIsMissing()
  @IsOptional()
  @IsNotEmpty()
  VAPID_PUBLIC_KEY?: string;

  @EmptyIsMissing()
  @IsOptional()
  @IsNotEmpty()
  VAPID_PRIVATE_KEY?: string;

  /** Where a push service reaches whoever runs this server: `mailto:…` or `https://…`. Needed with the two keys. */
  @EmptyIsMissing()
  @IsOptional()
  @Matches(/^(mailto:[^\s@]+@[^\s@]+|https:\/\/\S+)$/)
  VAPID_SUBJECT?: string;

  /** The service account of Firebase: its JSON file, or the base64 of it. Without it, phones get no notifications. */
  @EmptyIsMissing()
  @IsOptional()
  @IsNotEmpty()
  FCM_SERVICE_ACCOUNT?: string;

  /** Where the app reaches LiveKit, inside the network. Needed with `LIVEKIT_PUBLIC_URL`, like the two below. */
  @EmptyIsMissing()
  @ValidateIf(hasMediaServer)
  @IsUrl(WEB_ADDRESS)
  LIVEKIT_URL?: string;

  /** What we sign the tokens of a call with, and LiveKit its events. */
  @EmptyIsMissing()
  @ValidateIf(hasMediaServer)
  @IsNotEmpty()
  LIVEKIT_API_KEY?: string;

  @EmptyIsMissing()
  @ValidateIf(hasMediaServer)
  @MinLength(32)
  LIVEKIT_API_SECRET?: string;

  /** The relay for calls between two people: `turn:<host>:3478?transport=udp,turn:…`. Without it, there is none. */
  @EmptyIsMissing()
  @IsOptional()
  @Matches(/^turns?:[^\s,]+(,turns?:[^\s,]+)*$/)
  TURN_URLS?: string;

  /** What the relay knows too: with it we make a login for each person. Needed with `TURN_URLS`. */
  @EmptyIsMissing()
  @ValidateIf(({ TURN_URLS }: Env) => TURN_URLS !== undefined)
  @MinLength(32)
  TURN_SECRET?: string;

  /** From how many percent on the disk of the server counts as full, so that a call that must be recorded can't start (PROD-DISK-02d). */
  @Transform(({ value }: { value: unknown }) =>
    value === "" ? 90 : Number(value),
  )
  @IsInt()
  @Min(1)
  @Max(99)
  DISK_URGENT_PERCENT = 90;

  /**
   * `<host>:<port>` of the mail catcher on a developer's computer and in tests, which gets every email while no mail server is stored. A
   * server refuses it: there the mail server is only in the operations console.
   */
  @EmptyIsMissing()
  @IsOptional()
  @Matches(/^[\w.-]+:\d{1,5}$/)
  MAIL_CATCHER?: string;

  /** Lets addresses that users type lead into a private network. Only for a developer's computer and tests (SEC-IO-06). */
  @Transform(
    ({ value }: { value: unknown }) => value === true || value === "true",
  )
  @IsBoolean()
  ALLOW_PRIVATE_NETWORK = false;

  /** Where the app runs. Only `local` accepts the settings of `.env.example`: anything else counts as a server (DEP-SRV-05). */
  @IsIn(["local", "staging", "production"])
  @Transform(({ value }: { value: unknown }) =>
    value === "local" || value === "staging" ? value : "production",
  )
  ENVIRONMENT = "production";

  /** Whether this process does the jobs too. `false` when another container does them (ASYNC-RUN-01b). */
  @IsBooleanString()
  RUNS_RECEIVERS = "true";

  /** The most live connections of one organization at once, over all copies of the app (API-LIVE-03). */
  @Type(() => Number)
  @IsInt()
  @Min(1)
  LIVE_CONNECTIONS_PER_ORGANIZATION = 2000;

  @IsNotEmpty()
  OTEL_SERVICE_NAME = "api";

  @IsOptional()
  @IsIn(["trace", "debug", "info", "warn", "error"])
  LOG_LEVEL = "info";

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(65_535)
  PORT = 3000;
}

/** How every secret of `.env.example` begins. Everybody can read them there. */
const PUBLISHED = "local-only-";

/** The settings that a server refuses, because they are only for a developer's computer (DEP-SRV-05b). */
function onlyForLocal(env: Env): string[] {
  const published = Object.entries(env)
    .filter(
      ([, value]) => typeof value === "string" && value.includes(PUBLISHED),
    )
    .map(([name]) => name);
  return [
    ...published,
    ...(env.ALLOW_PRIVATE_NETWORK ? ["ALLOW_PRIVATE_NETWORK"] : []),
    ...(env.MAIL_CATCHER === undefined ? [] : ["MAIL_CATCHER"]),
    ...(env.FILE_SCAN === "test" ? ["FILE_SCAN"] : []),
  ];
}

/** The settings of notifications that don't belong together, or aren't what they should be. */
function wrongPushKeys(env: Env): string[] {
  const {
    VAPID_PUBLIC_KEY: publicKey,
    VAPID_PRIVATE_KEY: privateKey,
    VAPID_SUBJECT: subject,
    FCM_SERVICE_ACCOUNT: account,
  } = env;
  const wrong: string[] = [];
  if (publicKey !== undefined || privateKey !== undefined) {
    if (!isVapidPair(publicKey ?? "", privateKey ?? ""))
      wrong.push("VAPID_PUBLIC_KEY", "VAPID_PRIVATE_KEY");
    if (subject === undefined) wrong.push("VAPID_SUBJECT");
  }
  if (account !== undefined && readFirebaseAccount(account) === undefined)
    wrong.push("FCM_SERVICE_ACCOUNT");
  return wrong;
}

/**
 * Checks the environment.
 *
 * @throws Error with the names of the variables that are wrong, and never their values.
 */
export function validateEnv(environment: Record<string, unknown>): Env {
  const env = plainToInstance(Env, environment, { exposeDefaultValues: true });
  const wrong = validateSync(env, { skipMissingProperties: false }).map(
    ({ property }) => property,
  );
  wrong.push(...wrongPushKeys(env));
  const isOnServer = env.ENVIRONMENT !== "local";
  if (isOnServer) wrong.push(...onlyForLocal(env));
  const keys = readEncryptionKeys(environment, { isOnServer });
  if (Array.isArray(keys)) wrong.push(...keys);
  else env.ENCRYPTION_KEYS = keys;
  if (wrong.length === 0) return env;
  throw new Error(
    `Missing or wrong environment variables: ${wrong.join(", ")}`,
  );
}
