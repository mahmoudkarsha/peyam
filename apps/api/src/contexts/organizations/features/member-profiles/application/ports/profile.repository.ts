import type { MemberRole } from "../../../../shared/member-role.js";

/** What every member sees of another one. */
export interface MemberProfile {
  readonly userId: string;
  readonly name: string;
  readonly role: MemberRole;
  /** Missing only for somebody who became a member without our code, until something of theirs is changed. */
  readonly handle?: string | undefined;
  readonly bio?: string | undefined;
  readonly pictureFileId?: string | undefined;
}

/** A profile to make. */
export interface NewProfile {
  readonly userId: string;
  readonly handle: string;
  readonly createsGroups: boolean;
  readonly idempotencyKey?: string | undefined;
}

/** What can be changed. What is missing stays. */
export interface ProfileChanges {
  readonly handle?: string | undefined;
  readonly createsGroups?: boolean | undefined;
  /** `null` removes it. */
  readonly bio?: string | null | undefined;
  /** `null` removes it. */
  readonly pictureFileId?: string | null | undefined;
}

/** Which members somebody looks for: all conditions count together. */
export interface ProfileQuery {
  readonly handleKey?: string | undefined;
  readonly userIds?: readonly string[] | undefined;
  readonly limit: number;
  readonly cursor?: string | undefined;
}

/** The profiles of the members of one organization. Every call is inside `runFor(organizationId, …)`. */
export abstract class ProfileRepository {
  /** In the order of the IDs of the people. */
  abstract find(
    organizationId: string,
    query: ProfileQuery,
  ): Promise<MemberProfile[]>;
  /** The address of a member who has no profile yet. */
  abstract addressWithoutProfile(
    organizationId: string,
    userId: string,
  ): Promise<string | undefined>;
  /** The keys of all handles that begin with this one. */
  abstract keysLike(
    organizationId: string,
    handleKey: string,
  ): Promise<string[]>;
  /** False when somebody has the handle, or the person has a profile. */
  abstract add(organizationId: string, profile: NewProfile): Promise<boolean>;
  /** False when somebody else has the handle. */
  abstract change(
    organizationId: string,
    userId: string,
    changes: ProfileChanges,
  ): Promise<boolean>;
  abstract noticeReader(
    organizationId: string,
    userId: string,
  ): Promise<{ joinedAt: Date; confirmedAt?: Date } | undefined>;
  /** Never goes back to an earlier change of the recording. */
  abstract confirmRecording(
    organizationId: string,
    userId: string,
    changedAt: Date,
  ): Promise<void>;
  /** Whose profile was made with this key in the last 24 hours. */
  abstract findByKey(
    organizationId: string,
    idempotencyKey: string,
  ): Promise<string | undefined>;
  /** The file of the picture. Nobody else changes the profile until the transaction ends. */
  abstract holdPicture(
    organizationId: string,
    userId: string,
  ): Promise<string | undefined>;
  /** Returns the file of the picture that it had. */
  abstract remove(
    organizationId: string,
    userId: string,
  ): Promise<string | undefined>;
}
