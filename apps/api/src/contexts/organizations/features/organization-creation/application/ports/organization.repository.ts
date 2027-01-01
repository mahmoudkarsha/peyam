/** An organization, as its maker gets it. */
export interface NewOrganization {
  readonly id: string;
  readonly name: string;
  readonly slug: string;
  readonly createdAt: Date;
}

/** What an organization is made of. */
export interface OrganizationOrder {
  readonly id: string;
  readonly customerId: string;
  readonly ownerUserId: string;
  readonly name: string;
  readonly slug: string;
  readonly idempotencyKey?: string | undefined;
}

/** What is known of the person who wants an organization. */
export interface Maker {
  readonly name: string;
  /** Of all organizations that they own. */
  readonly ownedOrganizationIds: readonly string[];
  /** Whether they are in any, also in one that waits for its removal. */
  readonly isMember: boolean;
  /** They proved that the address is theirs. */
  readonly isVerified: boolean;
}

/** The organizations and their owners, in the tables of the login. Every call is inside a transaction. */
export abstract class OrganizationRepository {
  /** Makes others who create for the same person wait until the transaction ends. */
  abstract lockMaker(userId: string): Promise<void>;
  abstract maker(userId: string): Promise<Maker>;
  /** The organization that this person made with this key in the last 24 hours. */
  abstract findByIdempotencyKey(
    userId: string,
    key: string,
  ): Promise<NewOrganization | undefined>;
  /** Makes the organization and its owner. Undefined when the slug is taken. */
  abstract add(order: OrganizationOrder): Promise<NewOrganization | undefined>;
}
