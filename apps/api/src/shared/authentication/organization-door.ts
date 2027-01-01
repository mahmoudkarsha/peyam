import { Inject, Injectable } from "@nestjs/common";
import type { Pool } from "pg";
import { ErrorCode } from "@/shared/errors/generated/error-code.js";
import { AUTH_POOL } from "./auth.js";
import { isDeleted } from "./deleted-organizations.js";
import { OrganizationStandings, suspended } from "./organization-standings.js";
import { RefusedCallerError, refuseWithoutLogin } from "./refusal.js";
import { isOnForCustomer } from "./switches.js";

/**
 * What the guards check about the organization that somebody works in, for one that they are only about to enter. Ask before a
 * transaction: it has connections of its own.
 */
@Injectable()
export class OrganizationDoor {
  constructor(
    @Inject(AUTH_POOL) private readonly pool: Pool,
    private readonly standings: OrganizationStandings,
  ) {}

  /** @throws RefusedCallerError when nobody gets into it right now: it was deleted or suspended, or its login is off. */
  async refuseClosed(organizationId: string): Promise<void> {
    if (await isDeleted(this.pool, organizationId))
      throw new RefusedCallerError(
        ErrorCode.ORGANIZATION_NOT_FOUND,
        "There is no such organization.",
      );
    await refuseWithoutLogin(this.pool, organizationId);
    if ((await this.standings.find(organizationId)).isSuspended)
      throw suspended();
  }

  /**
   * The switch for everybody doesn't count here: it closes the sign-up for strangers, and whoever closes it still invites their own people.
   *
   * @throws RefusedCallerError when its customer gets no new people (OPS-SWITCH-02b).
   */
  async refuseNewPeople(organizationId: string): Promise<void> {
    if (await isOnForCustomer(this.pool, "registration", organizationId))
      return;
    throw new RefusedCallerError(
      ErrorCode.REGISTRATION_DISABLED,
      "Nobody can be invited or added at the moment.",
    );
  }
}
