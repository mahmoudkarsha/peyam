import { Inject, Injectable } from "@nestjs/common";
import {
  type Permission,
  permissionsOfMember,
} from "@newstarters/talk-authorization";
import type { Pool } from "pg";
import { AUTH_POOL } from "@/shared/authentication/auth.js";
import {
  type Barrier,
  BARRIER_COLUMNS,
  LOGIN_TABLES,
} from "@/shared/authentication/login-barriers.js";
import { OrganizationStandings } from "@/shared/authentication/organization-standings.js";
import type { EndReason, LivePerson } from "../live-message.js";

/** A login in an organization: what a connection was opened with. */
export interface LiveLogin extends LivePerson {
  readonly sessionId: string;
}

/** What somebody may do now, or why their connection has to end. */
export type Verdict =
  | {
      readonly permissions: readonly Permission[];
      readonly emailVerified: boolean;
    }
  | { readonly ends: EndReason };

/** What the database knows of a login, and whether its organization is suspended. */
export interface LoginFacts extends Readonly<Record<Barrier, boolean>> {
  readonly emailVerified: boolean;
  /** The organization that the login works in now. */
  readonly activeOrganizationId: string | null;
  readonly memberRole: string | null;
  readonly isSuspended: boolean;
}

/** One row for each login that was asked for, also when nothing of it is there any more. */
const FACTS = `
select w.at::int as "at", coalesce(u.email_verified, false) as "emailVerified",
  s.active_organization_id as "activeOrganizationId", m.role as "memberRole",
  ${BARRIER_COLUMNS}
from unnest($1::uuid[], $2::uuid[], $3::uuid[]) with ordinality as w(user_id, session_id, organization_id, at)
${LOGIN_TABLES}`;

/** What the client hears: the first one that holds counts. A new barrier needs its line here. */
const ENDS = {
  isBlocked: "ACCOUNT_BLOCKED",
  isSuspended: "ORGANIZATION_SUSPENDED",
  isDeleted: "ORGANIZATION_SUSPENDED",
  isNoMember: "MEMBERSHIP_ENDED",
  isSignedOut: "SIGNED_OUT",
  isSuperAdmin: "SIGNED_OUT",
  worksElsewhere: "ORGANIZATION_CHANGED",
  mustChangePassword: "SIGNED_OUT_BY_ADMIN",
  isLoginOff: "SIGNED_OUT_BY_ADMIN",
  // The login itself goes on: they set up the second step with it, and connect after that.
  lacksSecondStep: "SECOND_STEP_REQUIRED",
} as const satisfies Readonly<
  Record<Barrier | "isSuspended" | "worksElsewhere", EndReason>
>;

/** So many organizations are asked for at once: each may need a connection to the database. */
const AT_ONCE = 5;

/** Asks for many connections in one query whether they may go on. The same questions as the guards of a request. */
@Injectable()
export class ConnectionCheck {
  constructor(
    @Inject(AUTH_POOL) private readonly pool: Pool,
    private readonly standings: OrganizationStandings,
  ) {}

  /** In the order of the logins. */
  async look(logins: readonly LiveLogin[]): Promise<Verdict[]> {
    if (logins.length === 0) return [];
    const [{ rows }, suspended] = await Promise.all([
      this.pool.query<Omit<LoginFacts, "isSuspended"> & { at: number }>(FACTS, [
        logins.map(({ userId }) => userId),
        logins.map(({ sessionId }) => sessionId),
        logins.map(({ organizationId }) => organizationId),
      ]),
      this.suspendedAmong(logins),
    ]);
    const facts = new Map(rows.map((row) => [row.at, row]));
    return logins.map(({ organizationId }, index) => {
      const found = facts.get(index + 1);
      return found === undefined
        ? { ends: "SIGNED_OUT" }
        : verdictOf(organizationId, {
            ...found,
            isSuspended: suspended.has(organizationId),
          });
    });
  }

  /** The answers are remembered for a few seconds, for all copies of the app together. */
  private async suspendedAmong(
    logins: readonly LiveLogin[],
  ): Promise<ReadonlySet<string>> {
    const ids = [
      ...new Set(logins.map(({ organizationId }) => organizationId)),
    ];
    const suspended = new Set<string>();
    for (let from = 0; from < ids.length; from += AT_ONCE)
      // oxlint-disable-next-line no-await-in-loop -- the requests need the database too
      await Promise.all(
        ids.slice(from, from + AT_ONCE).map(async (id) => {
          if ((await this.standings.find(id)).isSuspended) suspended.add(id);
        }),
      );
    return suspended;
  }
}

/** Whether a login may stay connected, and as what. */
export function verdictOf(organizationId: string, facts: LoginFacts): Verdict {
  const now = {
    ...facts,
    worksElsewhere: facts.activeOrganizationId !== organizationId,
  };
  const reason = keysOf(ENDS).find((name) => now[name]);
  return reason === undefined
    ? {
        permissions: permissionsOfMember(facts.memberRole ?? ""),
        emailVerified: facts.emailVerified,
      }
    : { ends: ENDS[reason] };
}

/** In the order in which they are written. */
function keysOf<Name extends string>(
  named: Readonly<Record<Name, unknown>>,
): Name[] {
  return Object.keys(named) as Name[];
}
