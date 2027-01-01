import type { User } from "../domain/user";
import { authClient } from "./auth-client";

/**
 * Who has the session, asked from the login itself: the gateway serves no other part of the API at this console's
 * address (OPS-01c).
 *
 * @returns The user, or `null` for a visitor.
 */
export async function loadUser(signal?: AbortSignal): Promise<User | null> {
  const answer = await authClient.getSession({
    fetchOptions: { signal: signal ?? null },
  });
  if (!answer) return null;
  const { id, name, email, ...more } = answer.user as typeof answer.user & {
    role?: string;
    twoFactorEnabled?: boolean;
  };
  return {
    id,
    name,
    email,
    isSuperAdmin: more.role === "super-admin",
    hasSecondFactor: more.twoFactorEnabled === true,
  };
}
