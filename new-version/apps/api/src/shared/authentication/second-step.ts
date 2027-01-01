import type { Pool } from "pg";
import { ErrorCode } from "@/shared/errors/generated/error-code.js";
import { RefusedCallerError } from "./refusal.js";

/** Whether `u` has a second factor that is on. */
const HAS_FACTOR = `coalesce(u.two_factor_enabled, false)
  and exists (select 1 from two_factors f where f.user_id = u.id and f.verified)`;

/**
 * For a statement with the tables `users u`, `sessions s` and `organizations o`, where the last two can be missing: whether the login isn't
 * enough. A super admin always needs a second step, and everybody in an organization whose owner asks for it. Having one isn't enough
 * either: the login itself must have been made with it.
 */
export const LACKS_SECOND_STEP = `((u.role = 'super-admin' or coalesce(o.second_step_required, false))
  and not (${HAS_FACTOR} and coalesce(s.second_step, false)))`;

/** Whether this login can't be used yet, except to set up a second step. */
export async function lacksSecondStep(
  pool: Pool,
  {
    userId,
    sessionId,
    organizationId,
  }: { userId: string; sessionId: string; organizationId: string | undefined },
): Promise<boolean> {
  const { rows } = await pool.query<{ lacks: boolean }>(
    `select ${LACKS_SECOND_STEP} as lacks from users u
     left join sessions s on s.id = $2 and s.user_id = u.id
     left join organizations o on o.id = $3::uuid where u.id = $1`,
    [userId, sessionId, organizationId ?? null],
  );
  return rows[0]?.lacks ?? true;
}

/** Whether somebody has to keep their second factor: as a super admin, or because an organization that they are in asks for it. */
export async function mustKeepFactor(
  pool: Pool,
  userId: string,
): Promise<boolean> {
  const { rows } = await pool.query<{ must: boolean }>(
    `select u.role = 'super-admin' or exists (
       select 1 from members m join organizations o on o.id = m.organization_id
       where m.user_id = u.id and o.second_step_required and o.deleted_at is null) as must
     from users u where u.id = $1`,
    [userId],
  );
  return rows[0]?.must ?? true;
}

/** The answer to somebody who has to set up a second step first. */
export function secondStepRequired(): RefusedCallerError {
  return new RefusedCallerError(
    ErrorCode.SECOND_STEP_REQUIRED,
    "Set up a second step, or log in with it.",
  );
}
