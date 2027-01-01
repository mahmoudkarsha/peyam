/** Who belongs to an organization. */
export abstract class OrganizationMembers {
  /** Which of these people are members. */
  abstract among(
    organizationId: string,
    userIds: readonly string[],
  ): Promise<ReadonlySet<string>>;
}
