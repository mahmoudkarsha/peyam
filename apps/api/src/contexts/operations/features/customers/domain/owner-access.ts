import { ValidationFailedError } from "@/shared/errors/shared-errors.js";

/** How the owner of a new customer gets in. */
export type OwnerAccess = "INVITATION" | "PASSWORD";

/**
 * The temporary password of the owner, or none for an invitation.
 *
 * @throws ValidationFailedError when a password comes with an invitation, or is missing without one.
 */
export function temporaryPasswordFor(
  access: OwnerAccess,
  password: string | undefined,
): string | undefined {
  const field = "temporaryPassword";
  if (access === "PASSWORD" && password === undefined)
    throw new ValidationFailedError([{ field, code: "REQUIRED" }]);
  if (access === "INVITATION" && password !== undefined)
    throw new ValidationFailedError([{ field, code: "NOT_ALLOWED" }]);
  return password;
}
