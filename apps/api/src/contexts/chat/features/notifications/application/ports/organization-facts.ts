/** What a notification to a whole organization needs. The area `organizations` knows it. */
export abstract class OrganizationFacts {
  /** Undefined when it is deleted. */
  abstract nameOf(organizationId: string): Promise<string | undefined>;
  /** When recording was last switched on or off. */
  abstract recordingChangedAt(
    organizationId: string,
  ): Promise<Date | undefined>;
  /** In the order of their IDs. */
  abstract membersAfter(
    organizationId: string,
    userId: string | undefined,
    limit: number,
  ): Promise<string[]>;
}
