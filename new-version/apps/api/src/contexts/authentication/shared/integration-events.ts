/** A super admin has banned somebody, or an account is blocked for another reason: they are out of every organization at once. */
export class AccountBlocked {
  constructor(
    readonly userId: string,
    /** ISO 8601: an event travels as a job, and a `Date` would arrive as a text. */
    readonly blockedAt: string,
  ) {}
}
