/** Why and for how long somebody can't come in. */
export interface Ban {
  readonly reason?: string | undefined;
  /** For good when missing. */
  readonly expiresAt?: Date | undefined;
}

/** A ban that has run out counts no more. */
export function isBanned(
  ban: { readonly banned: boolean } & Pick<Ban, "expiresAt">,
  now: Date = new Date(),
): boolean {
  return ban.banned && (ban.expiresAt === undefined || ban.expiresAt > now);
}
