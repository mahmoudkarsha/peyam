import { LACKS_SECOND_STEP } from "./second-step.js";

/**
 * Every reason in the login library's tables why a login gets nothing of an organization now, as SQL for `LOGIN_TABLES`. The guards of a
 * request ask the same one by one. Whoever decides without a request, for a live connection, a call, a notification or a long export, takes
 * all of them from here: a new rule is one line, and holds everywhere. Whether the organization is suspended, `OrganizationStandings` says.
 */
const BARRIERS = {
  isBlocked:
    "coalesce(u.banned and (u.ban_expires_at is null or u.ban_expires_at > now()), false)",
  // Its rows wait for the removal, with its members.
  isDeleted: "o.deleted_at is not null",
  isNoMember: "m.role is null",
  isSignedOut: "s.id is null",
  // The platform's side sees nothing of customers, also as a member (ADR 0006).
  isSuperAdmin: "coalesce(u.role = 'super-admin', false)",
  mustChangePassword: "coalesce(u.must_change_password, false)",
  isLoginOff: "not coalesce(p.login_enabled and c.login_enabled, false)",
  lacksSecondStep: `coalesce(${LACKS_SECOND_STEP}, true)`,
} as const;

/** One reason why a login gets nothing. */
export type Barrier = keyof typeof BARRIERS;

/** The tables that the barriers ask, for a `w` with `user_id`, `session_id` and `organization_id`. Each can be missing. */
export const LOGIN_TABLES = `left join users u on u.id = w.user_id
left join sessions s on s.id = w.session_id and s.user_id = w.user_id and s.expires_at > now()
left join members m on m.organization_id = w.organization_id and m.user_id = w.user_id
left join organizations o on o.id = w.organization_id
left join customers c on c.id = o.customer_id
left join platform_settings p on true`;

/** Each barrier as a column with its name. */
export const BARRIER_COLUMNS = Object.entries(BARRIERS)
  .map(([name, condition]) => `${condition} as "${name}"`)
  .join(",\n  ");

/** Whether nothing is in the way. */
export const NO_BARRIER = `not (${Object.values(BARRIERS).join("\n  or ")})`;
