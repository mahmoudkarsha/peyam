/** A super admin has banned somebody, or an account is blocked for another reason: they are out of every organization at once. */
export class AccountBlocked {
  constructor(
    readonly userId: string,
    /** ISO 8601: an event travels as a job, and a `Date` would arrive as a text. */
    readonly blockedAt: string,
  ) {}
}

/** Why somebody was signed out by somebody or something else. */
export type SignOutReason = "SIGNED_OUT_BY_ADMIN" | "SIGNED_IN_ELSEWHERE";

/** People were signed out. Their open connections end, and so does a call that they are in. */
export class SessionsEnded {
  constructor(
    /** At most 500: an organization with more people gets several events. */
    readonly userIds: readonly string[],
    readonly reason: SignOutReason,
    readonly endedAt: string,
    /** The login that goes on, when only the others ended. */
    readonly keptSessionId?: string,
  ) {}
}
