/** The logins of members. Every call is inside a transaction. */
export abstract class MemberSessionRepository {
  /** Makes others who end or keep logins of this person wait until the transaction ends. */
  abstract hold(userId: string): Promise<void>;
  /** Ends every login of one person. */
  abstract endAllOf(userId: string): Promise<void>;
  /** Ends every login of all members but this one. Returns who was logged in. */
  abstract endAllInBut(
    organizationId: string,
    userId: string,
  ): Promise<string[]>;
  /** Ends the other logins of a person, when this one is still there. Returns how many it ended. */
  abstract endOthers(userId: string, sessionId: string): Promise<number>;
}
