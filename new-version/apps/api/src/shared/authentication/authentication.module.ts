import {
  Global,
  Inject,
  Logger,
  Module,
  type OnApplicationShutdown,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Pool } from "pg";
import type { Env } from "@/config/env.schema.js";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { EmailModule } from "@/shared/email/email.module.js";
import { Outbox } from "@/shared/messaging/outbox.js";
import { RateLimiter } from "@/shared/rate-limits/rate-limiter.js";
import { AddressLinks, AddressProofs } from "./address-proofs.js";
import { AUTH_POOL, type AuthSettings, LIBRARY_POOL } from "./auth.js";
import { authSettingsIn, ourOriginsIn } from "./auth-settings.js";
import { OUR_ORIGINS } from "./authentication.guard.js";
import { CallerFinder } from "./caller-finder.js";
import { LoginChanges } from "./login-changes.js";
import { LoginFeatures } from "./login-features.js";
import { LoginGuesses } from "./login-guesses.js";
import { LoginLibrary } from "./login-library.js";
import { OutboxLoginMail } from "./login-mail.js";
import { LoginMailSender } from "./login-mail.sender.js";
import { LoginPaths } from "./login-paths.js";
import { OrganizationDoor } from "./organization-door.js";
import { OrganizationStandings } from "./organization-standings.js";
import { Reauthentication } from "./reauthentication.js";
import { SecondFactorRules } from "./second-factor-rules.js";
import { SignUps } from "./sign-ups.js";

type Config = ConfigService<Env, true>;

const SETTINGS = Symbol("The settings of the login");
type Settings = ReturnType<typeof authSettingsIn> &
  Pick<AuthSettings, "pool" | "libraryPool">;

const logger = new Logger("AuthenticationModule");

/**
 * The login. Better Auth has connections of its own, because it knows nothing of our transactions, and our rules around
 * it have others (`AuthSettings.libraryPool` says why).
 */
@Global()
@Module({
  imports: [EmailModule],
  providers: [
    { provide: AUTH_POOL, inject: [ConfigService], useFactory: createPool },
    { provide: LIBRARY_POOL, inject: [ConfigService], useFactory: createPool },
    {
      provide: LoginLibrary,
      inject: [SETTINGS, OutboxLoginMail, RateLimiter, LoginFeatures],
      useFactory: (
        settings: Settings,
        mail: OutboxLoginMail,
        limits: RateLimiter,
        features: LoginFeatures,
      ) => new LoginLibrary({ ...settings, mail, limits, features }),
    },
    {
      provide: SETTINGS,
      inject: [ConfigService, AUTH_POOL, LIBRARY_POOL],
      useFactory: (
        config: Config,
        pool: Pool,
        libraryPool: Pool,
      ): Settings => ({ ...authSettingsIn(config), pool, libraryPool }),
    },
    {
      provide: OutboxLoginMail,
      inject: [UnitOfWork, Outbox],
      useFactory: (uow: UnitOfWork, outbox: Outbox) =>
        new OutboxLoginMail(uow, outbox),
    },
    { provide: OUR_ORIGINS, inject: [ConfigService], useFactory: ourOriginsIn },
    SignUps,
    LoginPaths,
    LoginChanges,
    OrganizationStandings,
    AddressProofs,
    AddressLinks,
    OrganizationDoor,
    LoginFeatures,
    CallerFinder,
    LoginMailSender,
    Reauthentication,
    SecondFactorRules,
    LoginGuesses,
  ],
  exports: [
    LoginLibrary,
    AUTH_POOL,
    OUR_ORIGINS,
    SignUps,
    LoginPaths,
    LoginChanges,
    OrganizationStandings,
    AddressProofs,
    AddressLinks,
    OrganizationDoor,
    CallerFinder,
    Reauthentication,
  ],
})
export class AuthenticationModule implements OnApplicationShutdown {
  constructor(
    @Inject(AUTH_POOL) private readonly pool: Pool,
    @Inject(LIBRARY_POOL) private readonly libraryPool: Pool,
  ) {}

  async onApplicationShutdown(): Promise<void> {
    await Promise.all([this.pool.end(), this.libraryPool.end()]);
  }
}

function createPool(config: Config): Pool {
  const pool = new Pool({
    connectionString: config.get("DATABASE_URL", { infer: true }),
    max: config.get("LOGIN_POOL_SIZE", { infer: true }), // TECH-DATA-01a
    // Whoever gets none in this time gets an error, instead of waiting without an end.
    connectionTimeoutMillis: 10_000,
  });
  // Without this, a lost connection stops the whole app (AUTHN-IN-02d).
  pool.on("error", (error) => {
    logger.error({ err: error }, "database connection lost");
  });
  return pool;
}
