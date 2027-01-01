import { Injectable } from "@nestjs/common";
import { OrganizationStandings } from "@/shared/authentication/organization-standings.js";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import type { Login, OpenLogin } from "./login.js";
import { LoginRepository } from "./ports/login.repository.js";

/**
 * Which logins still count, for whoever keeps something for a login and not only for a person: the devices that get notifications. It asks the
 * same as the guards of a request, so nobody hears of an organization that they couldn't open now.
 */
@Injectable()
export class OpenLogins {
  constructor(
    private readonly logins: LoginRepository,
    private readonly standings: OrganizationStandings,
    private readonly uow: UnitOfWork,
  ) {}

  /**
   * Those of them whose person may be in this organization now. All others are missing: logged out, blocked, no member any more, without a
   * password of their own, or the organization is suspended. Call it outside of a transaction.
   */
  async reaching(
    organizationId: string,
    logins: readonly Login[],
  ): Promise<OpenLogin[]> {
    if (logins.length === 0) return [];
    if ((await this.standings.find(organizationId)).isSuspended) return [];
    return this.uow.run(async () =>
      this.logins.reaching(organizationId, logins),
    );
  }

  /**
   * Those of them that are over for good: logged out, blocked, or of somebody who is in no organization any more. What belongs to them can be
   * deleted.
   */
  async endedAmong(logins: readonly Login[]): Promise<Login[]> {
    if (logins.length === 0) return [];
    const open = new Set(
      await this.uow.run(async () => this.logins.openAmong(logins)),
    );
    return logins.filter(({ sessionId }) => !open.has(sessionId));
  }
}
