import { SelfBanError } from "./customer-organization.errors.js";

/**
 * Nobody bans themselves, so the super admin who bans is always one who stays.
 *
 * @throws SelfBanError
 */
export function assertMayBan(actorId: string, userId: string): void {
  if (actorId === userId) throw new SelfBanError();
}
