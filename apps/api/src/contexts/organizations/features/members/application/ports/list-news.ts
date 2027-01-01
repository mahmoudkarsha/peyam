/** The way to the owners and admins of an organization who are connected. */
export abstract class ListNews {
  /** After the transaction. It never fails: whoever was away reads the lists when they come back. */
  abstract changed(
    organizationId: string,
    userIds: readonly string[],
    list: "MEMBERS" | "INVITATIONS",
  ): Promise<void>;
}
