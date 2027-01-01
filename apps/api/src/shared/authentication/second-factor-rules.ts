import { Inject, Injectable, type OnModuleInit } from "@nestjs/common";
import type { Pool } from "pg";
import { ForbiddenError } from "@/shared/errors/shared-errors.js";
import { AUTH_POOL } from "./auth.js";
import { LoginLibrary } from "./login-library.js";
import { LoginPaths } from "./login-paths.js";
import { Reauthentication } from "./reauthentication.js";
import { mustKeepFactor, secondStepRequired } from "./second-step.js";

/** What the library lets everybody do who is logged in and knows the password. The second one even tells the secret of the factor. */
const CHANGES_THE_FACTOR = [
  "/two-factor/disable",
  "/two-factor/get-totp-uri",
  "/two-factor/generate-backup-codes",
] as const;

/** Where the library checks the password of somebody who is logged in, and counts no tries. */
const CHECKS_THE_PASSWORD = ["/change-password", "/two-factor/enable"] as const;

/** Where a login ends, and where a new factor is switched on. */
const TAKES_A_CODE = [
  "/two-factor/verify-totp",
  "/two-factor/verify-backup-code",
] as const;

/**
 * What a stolen session isn't enough for. Nobody guesses the password with one, and the second factor of a super admin is worth something
 * even when the password was stolen too (`Reauthentication`).
 */
@Injectable()
export class SecondFactorRules implements OnModuleInit {
  constructor(
    private readonly paths: LoginPaths,
    private readonly library: LoginLibrary,
    private readonly reauthentication: Reauthentication,
    @Inject(AUTH_POOL) private readonly pool: Pool,
  ) {}

  onModuleInit(): void {
    // Before the other rules of this address: no password makes it right.
    this.paths.before("/two-factor/disable", async ({ userId }) => {
      if (userId !== undefined && (await mustKeepFactor(this.pool, userId)))
        throw secondStepRequired();
      return undefined;
    });
    for (const path of CHANGES_THE_FACTOR)
      this.paths.before(path, async ({ headers, userId, body }) => {
        if (userId === undefined) return undefined;
        const proof = { password: body["password"], code: body["code"] };
        const { reauthentication } = this;
        if (!(await reauthentication.confirmForFactor(headers, userId, proof)))
          await reauthentication.countTry(userId);
        return undefined;
      });
    for (const path of CHECKS_THE_PASSWORD)
      this.paths.before(path, async ({ userId }) => {
        if (userId !== undefined) await this.reauthentication.countTry(userId);
        return undefined;
      });
    // Only a right password gets that far. Any other answer goes on counting, or a second mistake would hide the first.
    for (const path of [...CHANGES_THE_FACTOR, ...CHECKS_THE_PASSWORD])
      this.paths.after(path, async ({ userId }, { isOk }) => {
        if (isOk && userId !== undefined)
          await this.reauthentication.forgetTries(userId);
      });
    for (const path of TAKES_A_CODE)
      this.paths.before(path, async ({ headers }) => {
        await this.refuseGuessing(headers);
        return undefined;
      });
  }

  /**
   * Somebody who is logged in and whose factor is on has nothing to do there. The library would answer whether a code is right, as often
   * as they ask, and nobody would count it.
   */
  private async refuseGuessing(headers: Headers): Promise<void> {
    const login = await this.library.auth.api.getSession({ headers });
    if (
      login !== null &&
      (await this.reauthentication.hasFactor(login.user.id))
    )
      throw new ForbiddenError();
  }
}
