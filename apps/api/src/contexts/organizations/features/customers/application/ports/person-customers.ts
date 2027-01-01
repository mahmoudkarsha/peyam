/** To which customers somebody belongs. Every call is inside a transaction. */
export abstract class PersonCustomers {
  /** Makes others who want to put the same person somewhere wait until the transaction ends. */
  abstract hold(userId: string): Promise<void>;
  /**
   * The customers of all organizations that they are in. One that was deleted counts until its data is removed: until then it can come
   * back, with its members.
   */
  abstract ofPerson(userId: string): Promise<readonly string[]>;
  /**
   * The same for whoever has this address.
   *
   * @param email - In small letters.
   */
  abstract ofAddress(email: string): Promise<readonly string[]>;
  abstract ofOrganization(organizationId: string): Promise<string | undefined>;
}
