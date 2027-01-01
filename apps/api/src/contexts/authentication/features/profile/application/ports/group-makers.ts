/** Who may make groups. The area `organizations` knows it. */
export abstract class GroupMakers {
  /** Whether this person may make groups and channels in this organization. */
  abstract includes(organizationId: string, userId: string): Promise<boolean>;
}
