import { APIError } from "better-auth/api";
import type { Pool } from "pg";
import { DomainError } from "@/shared/errors/domain-error.js";
import { ErrorCode } from "@/shared/errors/generated/error-code.js";
import { isOn } from "./switches.js";

/** Somebody who is known, but can't go on right now (OPS-SWITCH-01e, OPS-CUST-02b). */
export class RefusedCallerError extends DomainError {}

/** Refuses a person who has to choose a password first, and everybody else while the login is off. A super admin always gets in. */
export async function refusePerson(
  pool: Pool,
  user: { role?: string | null; mustChangePassword?: boolean | null },
  organizationId: string | undefined,
): Promise<void> {
  if (user.mustChangePassword === true)
    throw new RefusedCallerError(
      ErrorCode.PASSWORD_CHANGE_REQUIRED,
      "Choose a new password first.",
    );
  if (user.role === "super-admin") return;
  await refuseWithoutLogin(pool, organizationId);
}

/** Refuses everybody of an organization whose login is off, or everybody at all. */
export async function refuseWithoutLogin(
  pool: Pool,
  organizationId: string | undefined,
): Promise<void> {
  if (await isOn(pool, "login", organizationId)) return;
  throw new RefusedCallerError(
    ErrorCode.LOGIN_DISABLED,
    "Logging in is switched off at the moment.",
  );
}

/** The answer for an address of Better Auth that isn't open, as for one that it doesn't have. */
export function notThere(): APIError {
  return new APIError("NOT_FOUND", { message: "Not found" });
}

/** A refusal in Better Auth's own words, for a code that only its addresses answer with. */
export function refusal(code: string, message: string): APIError {
  return new APIError("FORBIDDEN", { code, message });
}
