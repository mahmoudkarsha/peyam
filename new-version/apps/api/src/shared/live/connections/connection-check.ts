import { Inject, Injectable } from "@nestjs/common";
import { type Permission, permissionsOfMember } from "@peyam/authorization";
import type { Pool } from "pg";
import { AUTH_POOL } from "@/shared/authentication/auth.js";
import { OrganizationStandings } from "@/shared/authentication/organization-standings.js";
import { LACKS_SECOND_STEP } from "@/shared/authentication/second-step.js";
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

/** What the database knows of a login. */
export interface LoginFacts {
  readonly role: string | null;
  readonly emailVerified: boolean;
  readonly isBanned: boolean;
  readonly hasSession: boolean;
  /** The organization that the login works in now. */
  readonly activeOrganizationId: string | null;
  readonly memberRole: string | null;
  readonly mustChangePassword: boolean;
  /** Whether logging in is on, for everybody and for this customer. */
  readonly loginIsOn: boolean;
  readonly isSuspended: boolean;
  /** They must log in with a second step, and didn't. */
  readonly lacksSecondStep: boolean;
}

/** One row for each login that was asked for, also when nothing of it is there any more. */
const FACTS = `
select w.at::int as "at", u.role, coalesce(u.email_verified, false) as "emailVerified",
  coalesce(u.banned and (u.ban_expires_at is null or u.ban_expires_at > now()), false) as "isBanned",
  s.id is not null as "hasSession", s.active_organization_id as "activeOrganizationId", m.role as "memberRole",
  coalesce(u.must_change_password, false) as "mustChangePassword",
  coalesce(p.login_enabled and c.login_enabled, false) as "loginIsOn",
  coalesce(${LACKS_SECOND_STEP}, true) as "lacksSecondStep"
from unnest($1::uuid[], $2::uuid[], $3::uuid[]) with ordinality as w(user_id, session_id, organization_id, at)
left join users u on u.id = w.user_id
left join sessions s on s.id = w.session_id and s.user_id = w.user_id and s.expires_at > now()
left join members m on m.organization_id = w.organization_id and m.user_id = w.user_id
left join organizations o on o.id = w.organization_id
left join customers c on c.id = o.customer_id
left join platform_settings p on true`;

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

/** The first reason that holds is the one that the client hears. */
export function verdictOf(organizationId: string, facts: LoginFacts): Verdict {
  const reasons: readonly (readonly [boolean, EndReason])[] = [
    [facts.isBanned, "ACCOUNT_BLOCKED"],
    [facts.isSuspended, "ORGANIZATION_SUSPENDED"],
    [facts.memberRole === null, "MEMBERSHIP_ENDED"],
    // The platform's side sees nothing of customers, also as a member (ADR 0006).
    [!facts.hasSession || facts.role === "super-admin", "SIGNED_OUT"],
    [facts.activeOrganizationId !== organizationId, "ORGANIZATION_CHANGED"],
    [facts.mustChangePassword || !facts.loginIsOn, "SIGNED_OUT_BY_ADMIN"],
    // They connect again, and hear then what is missing. The login itself goes on: they set up the second step with it.
    [facts.lacksSecondStep, "SERVER_STOPPING"],
  ];
  const ends = reasons.find(([holds]) => holds)?.[1];
  return ends === undefined
    ? {
        permissions: permissionsOfMember(facts.memberRole ?? ""),
        emailVerified: facts.emailVerified,
      }
    : { ends };
}
