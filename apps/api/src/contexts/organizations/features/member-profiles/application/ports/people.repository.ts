import type { MemberRole } from "../../../../shared/member-role.js";

/** Enough to draw somebody, as `Person` in the contract. A picture comes with the files. */
export interface Person {
  readonly userId: string;
  readonly name: string;
  /** Missing for somebody who left. */
  readonly handle?: string | undefined;
  readonly pictureFileId?: string | undefined;
}

/** Looks people up for other areas. Every call is inside `runFor(organizationId, …)`. */
export abstract class PeopleRepository {
  abstract find(
    organizationId: string,
    userIds: readonly string[],
  ): Promise<Person[]>;
  /** The members among them. Nobody can end their membership before the transaction ends. */
  abstract holdMembers(
    organizationId: string,
    userIds: readonly string[],
  ): Promise<string[]>;
  abstract createsGroups(
    organizationId: string,
    userId: string,
  ): Promise<boolean>;
  /** What somebody is here. Undefined for whoever is no member. */
  abstract roleOf(
    organizationId: string,
    userId: string,
  ): Promise<MemberRole | undefined>;
}
