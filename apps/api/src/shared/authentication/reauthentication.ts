import { Inject, Injectable } from "@nestjs/common";
import { isAPIError } from "better-auth/api";
import type { Pool } from "pg";
import { RateLimitedError } from "@/shared/errors/shared-errors.js";
import type { Locale } from "@/shared/languages/locale.js";
import { RateLimiter } from "@/shared/rate-limits/rate-limiter.js";
import { securityEvent } from "@/shared/security-events/security-events.js";
import { AUTH_POOL } from "./auth.js";
import { LoginLibrary } from "./login-library.js";
import {
  ConfirmationFailedError,
  SecondFactorNeededError,
} from "./reauthentication.errors.js";

const TRIES = 5;
const TRIES_WINDOW_MS = 15 * 60_000;

/** What only the person themselves knows and has. */
export interface Proof {
  readonly password: string;
  /** Of the authenticator app. */
  readonly code: string;
}

/** Somebody who proved a moment ago that it is them. Only {@link Reauthentication} makes one, so a use case that wants it can't forget the check. */
export class ConfirmedPerson {
  // oxlint-disable-next-line typescript/no-useless-constructor -- a class with a private field can't be written as a plain object
  constructor(
    readonly id: string,
    readonly email: string,
    /** For what is written to them. */
    readonly locale: Locale,
  ) {}
  // Makes the class different from every object with an `id` and an `email`.
  // oxlint-disable-next-line no-unused-private-class-members -- it exists for the type
  readonly #isConfirmed = true;
}

/** What is known about somebody's second factor. */
interface Account {
  readonly email: string;
  readonly locale: Locale;
  readonly role: string | null;
  readonly has_factor: boolean;
}

/**
 * Asks somebody who is logged in for the password and the second factor again. For what a stolen session must not be enough for. The
 * login library checks both, but counts no tries of somebody who is logged in, so this does, for all of its addresses together.
 */
@Injectable()
export class Reauthentication {
  constructor(
    private readonly library: LoginLibrary,
    private readonly limiter: RateLimiter,
    @Inject(AUTH_POOL) private readonly pool: Pool,
  ) {}

  /**
   * @param headers - Of the request: the library finds the session in them.
   * @throws SecondFactorNeededError without a second factor. The code of one that is only half set up would switch it on.
   * @throws ConfirmationFailedError when one of them is wrong.
   * @throws RateLimitedError after five wrong tries in 15 minutes, and while nobody can count them.
   */
  async confirm(
    headers: Headers,
    userId: string,
    { password, code }: Proof,
  ): Promise<ConfirmedPerson> {
    const account = await this.find(userId);
    if (account?.has_factor !== true) throw new SecondFactorNeededError();
    await this.takeTry(userId);
    // Both, always: how long it takes doesn't say either which one was wrong.
    const right = await Promise.all([
      this.isPassword(headers, password),
      this.isCode(headers, code),
    ]);
    await this.finish(userId, right.every(Boolean));
    return new ConfirmedPerson(userId, account.email, account.locale);
  }

  /**
   * For what a super admin changes about their own second factor. Otherwise a session and the password would be enough to replace it, and
   * then to confirm everything else. Here a backup code counts too, for whoever lost the phone: the library takes each one once.
   *
   * @returns Whether it asked. False for everybody else: the library checks their password.
   */
  async confirmForFactor(
    headers: Headers,
    userId: string,
    proof: { readonly password: unknown; readonly code: unknown },
  ): Promise<boolean> {
    const account = await this.find(userId);
    if (account?.role !== "super-admin" || !account.has_factor) return false;
    const { password, code } = proof;
    if (typeof password !== "string" || typeof code !== "string")
      throw new SecondFactorNeededError();
    await this.takeTry(userId);
    // One after the other: a backup code is used up when it is asked for.
    const isRight =
      (await this.isPassword(headers, password)) &&
      (/^\d{6}$/.test(code)
        ? await this.isCode(headers, code)
        : await this.isBackupCode(headers, code));
    await this.finish(userId, isRight);
    return true;
  }

  /** Whether they have a second factor that is on. */
  async hasFactor(userId: string): Promise<boolean> {
    return (await this.find(userId))?.has_factor ?? false;
  }

  private async find(userId: string): Promise<Account | undefined> {
    const { rows } = await this.pool.query<Account>(
      `select u.email, u.locale, u.role, coalesce(u.two_factor_enabled, false)
         and exists (select 1 from two_factors f where f.user_id = u.id and f.verified) as has_factor
       from users u where u.id = $1`,
      [userId],
    );
    return rows[0];
  }

  /**
   * Counts a try of a password that the library checks itself. Say `forgetTries` when it was right.
   *
   * @throws RateLimitedError as `confirm` does.
   */
  async countTry(userId: string): Promise<void> {
    await this.takeTry(userId);
  }

  async forgetTries(userId: string): Promise<void> {
    await this.limiter.forget(keyOf(userId));
  }

  /** Counted before the check, so that many tries at the same moment don't get through. */
  private async takeTry(userId: string): Promise<void> {
    const { hits, endsInMs } = await this.limiter.count(
      keyOf(userId),
      TRIES_WINDOW_MS,
    );
    // 0 is "nobody counts at the moment". Elsewhere that lets a request through; here it would allow guessing.
    if (hits === 0) throw new RateLimitedError(60);
    if (hits > TRIES) throw new RateLimitedError(Math.ceil(endsInMs / 1000));
  }

  private async finish(userId: string, isRight: boolean): Promise<void> {
    if (!isRight) {
      securityEvent("confirmation_failed", { userId });
      throw new ConfirmationFailedError();
    }
    await this.forgetTries(userId);
  }

  private async isPassword(headers: Headers, password: string) {
    return isTaken(
      this.library.auth.api.verifyPassword({ headers, body: { password } }),
    );
  }

  private async isCode(headers: Headers, code: string) {
    return isTaken(
      this.library.auth.api.verifyTOTP({ headers, body: { code } }),
    );
  }

  private async isBackupCode(headers: Headers, code: string) {
    return isTaken(
      this.library.auth.api.verifyBackupCode({ headers, body: { code } }),
    );
  }
}

/** Whether the library takes it. A fault, such as a lost database, is no answer. */
async function isTaken(asked: Promise<unknown>): Promise<boolean> {
  try {
    await asked;
    return true;
  } catch (error) {
    if (isAPIError(error) && error.statusCode < 500) return false;
    throw error;
  }
}

function keyOf(userId: string): string {
  return `confirmation:${userId}`;
}
