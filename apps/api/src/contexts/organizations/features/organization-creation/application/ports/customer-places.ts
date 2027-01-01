/** How many organizations a customer has and may have, in the table `customers`. Every call is inside a transaction. */
export abstract class CustomerPlaces {
  abstract idOfOrganization(
    organizationId: string,
  ): Promise<string | undefined>;
  /** The customer of an organization that they own, or else the one whose first owner they are. */
  abstract idOfOwner(userId: string): Promise<string | undefined>;
  /** It is closed, and waits until its data is erased. */
  abstract isDeleted(id: string): Promise<boolean>;
  /** Makes a customer with this person as its owner, for somebody who signed up. */
  abstract addForOwner(id: string, name: string, userId: string): Promise<void>;
  /**
   * Counts one more organization. False when the customer has as many as they may.
   *
   * @param isUnlimited - Raises the limit instead when it is reached.
   */
  abstract takePlace(id: string, isUnlimited: boolean): Promise<boolean>;
  /** The day on which the first of their deleted organizations is removed, and gives its place back. */
  abstract nextRemovalDay(id: string): Promise<string | undefined>;
}
