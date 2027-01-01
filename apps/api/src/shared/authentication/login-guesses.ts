import { Inject, Injectable, type OnModuleInit } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { getIP } from "better-auth/api";
import type { Pool } from "pg";
import type { Env } from "@/config/env.schema.js";
import { RateLimitedError } from "@/shared/errors/shared-errors.js";
import { RateLimiter } from "@/shared/rate-limits/rate-limiter.js";
import {
  accountKey,
  securityEvent,
} from "@/shared/security-events/security-events.js";
import { AUTH_POOL } from "./auth.js";
import { LoginLibrary } from "./login-library.js";
import { LoginPaths, type LoginPathRequest } from "./login-paths.js";

const SIGN_IN = "/sign-in/email";
const WRONG_PASSWORD = "INVALID_EMAIL_OR_PASSWORD";

/** So many wrong passwords for one account in an hour are no mistakes of its owner. */
const GUESSED_FROM = 30;
const HOUR_MS = 60 * 60_000;
/** What an address that the account doesn't know has then, instead of 5 in a minute: 25 times less. */
const TRIES = 3;
const TRIES_WINDOW_MS = 15 * 60_000;

/**
 * Somebody who guesses the password of one account from many addresses stays below the limit of each address. Then every address that the
 * account doesn't know has fewer tries. Nobody is locked out by that: each address counts for itself, so the owner of the account gets in
 * with the right password from anywhere, and one of their own addresses or logins has no such limit. An address without an account is
 * treated the same, or this would tell which ones have one.
 */
@Injectable()
export class LoginGuesses implements OnModuleInit {
  // oxlint-disable-next-line max-params -- Nest gives each by itself
  constructor(
    private readonly paths: LoginPaths,
    private readonly library: LoginLibrary,
    private readonly limiter: RateLimiter,
    private readonly config: ConfigService<Env, true>,
    @Inject(AUTH_POOL) private readonly pool: Pool,
  ) {}

  onModuleInit(): void {
    this.paths.before(SIGN_IN, async (request) => {
      await this.refuseGuess(request);
      return undefined;
    });
    this.paths.after(SIGN_IN, async ({ body }, { isOk, body: answer }) => {
      const { code } = (answer ?? {}) as { readonly code?: unknown };
      if (!isOk && code === WRONG_PASSWORD) await this.note(body["email"]);
    });
  }

  /** @throws RateLimitedError when the account is being guessed, and this address had its tries. */
  private async refuseGuess({ headers, body }: LoginPathRequest) {
    const { email } = body;
    const account = this.accountOf(email);
    if (typeof email !== "string" || account === undefined) return;
    const { hits } = await this.limiter.look(failuresOf(account), HOUR_MS);
    if (hits < GUESSED_FROM) return;
    const address = getIP(headers, this.library.auth.options) ?? "";
    if (await this.isKnown(email.trim().toLowerCase(), address, headers))
      return;
    const tries = await this.limiter.count(
      `guessed-login:${account}:${address}`,
      TRIES_WINDOW_MS,
    );
    if (tries.hits > TRIES)
      throw new RateLimitedError(Math.ceil(tries.endsInMs / 1000));
  }

  /** Whether the person is logged in here, or is or was from this address. */
  private async isKnown(
    email: string,
    address: string,
    headers: Headers,
  ): Promise<boolean> {
    const [login, { rows }] = await Promise.all([
      this.library.auth.api.getSession({ headers }),
      this.pool.query(
        `select 1 from sessions s join users u on u.id = s.user_id
         where u.email = $1 and s.ip_address = $2 and $2 <> '' limit 1`,
        [email, address],
      ),
    ]);
    return login?.user.email === email || rows.length > 0;
  }

  /** Counts a wrong password, and says it when it is time to look: at 30 in an hour, 60, 120 and so on. */
  private async note(email: unknown): Promise<void> {
    const account = this.accountOf(email);
    if (account === undefined) return;
    const { hits } = await this.limiter.count(failuresOf(account), HOUR_MS);
    const times = hits / GUESSED_FROM;
    if (times >= 1 && Number.isInteger(Math.log2(times)))
      securityEvent("account_guessed", { account, failures: hits });
  }

  private accountOf(email: unknown): string | undefined {
    return accountKey(
      email,
      this.config.get("SECURITY_EVENTS_KEY", { infer: true }),
    );
  }
}

const failuresOf = (account: string) => `login-failures:${account}`;
