import { randomBytes } from "node:crypto";
import type { Auth } from "./auth.js";

/**
 * A link with which this user sets a password, once. Show it only to that person, and never write it to a log.
 *
 * @param page - The address of the page that asks for the new password.
 */
export async function oneTimeLink(
  auth: Auth,
  userId: string,
  page: string,
  hours: number,
): Promise<string> {
  const token = randomBytes(24).toString("base64url");
  const { internalAdapter } = await auth.$context;
  await internalAdapter.createVerificationValue({
    identifier: `reset-password:${token}`, // what Better Auth's /reset-password looks for
    value: userId,
    expiresAt: new Date(Date.now() + hours * 3_600_000),
  });
  return `${page}?token=${token}`;
}
