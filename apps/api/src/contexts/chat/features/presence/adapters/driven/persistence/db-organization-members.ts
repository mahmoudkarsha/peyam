import { Inject, Injectable } from "@nestjs/common";
import type { Pool } from "pg";
import { AUTH_POOL } from "@/shared/authentication/auth.js";
import { membersAmong } from "@/shared/authentication/members-among.js";
import { OrganizationMembers } from "../../../application/ports/organization-members.js";

/** Asks the members of the login tables. */
@Injectable()
export class DbOrganizationMembers extends OrganizationMembers {
  constructor(@Inject(AUTH_POOL) private readonly pool: Pool) {
    super();
  }

  async among(
    organizationId: string,
    userIds: readonly string[],
  ): Promise<ReadonlySet<string>> {
    return membersAmong(this.pool, organizationId, userIds);
  }
}
