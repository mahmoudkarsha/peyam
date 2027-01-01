import type { MemberProfile } from "./profile.repository.js";

/** One entry of the list, with its place in it. */
export interface ListedContact {
  readonly profile: MemberProfile;
  /** The start of the name, as the database puts it in order. */
  readonly place: string;
}

/** Which part of the own contacts somebody wants. */
export interface ContactQuery {
  /** The last entry of the page before. */
  readonly after?: readonly [place: string, userId: string] | undefined;
  readonly limit: number;
}

/** Whom members added to their contacts. Every call is inside `runFor(organizationId, …)`, and names whose contacts it is about. */
export abstract class ContactRepository {
  /** By name, and only who is a member now. */
  abstract list(
    organizationId: string,
    userId: string,
    query: ContactQuery,
  ): Promise<ListedContact[]>;
  /** Somebody who adds two people at the same moment adds one after the other, until the transaction ends. */
  abstract hold(organizationId: string, userId: string): Promise<void>;
  abstract count(organizationId: string, userId: string): Promise<number>;
  abstract has(
    organizationId: string,
    userId: string,
    contactUserId: string,
  ): Promise<boolean>;
  abstract add(
    organizationId: string,
    userId: string,
    contactUserId: string,
  ): Promise<void>;
  abstract remove(
    organizationId: string,
    userId: string,
    contactUserId: string,
  ): Promise<void>;
  /** What was added until then: the contacts of this person, and this person from the contacts of everybody else. */
  abstract removePerson(
    organizationId: string,
    userId: string,
    until: Date,
  ): Promise<void>;
}
