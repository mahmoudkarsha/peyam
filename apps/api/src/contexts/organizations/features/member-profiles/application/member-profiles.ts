import { Injectable } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { Outbox } from "@/shared/messaging/outbox.js";
import { firstFree, handleOfAddress, keyOf } from "../domain/handle.js";
import { MemberHandleTakenError } from "../domain/member-profile.errors.js";
import { MemberPictures } from "./member-pictures.js";
import {
  type ProfileChanges,
  ProfileRepository,
} from "./ports/profile.repository.js";

/** Of two who get the same handle at the same moment, one tries again. */
const TRIES = 5;

/** The job that gives somebody a profile. Its subject is the person. */
export const GIVE_MEMBER_PROFILE = "give-member-profile";

/** What the job knows. */
export interface MemberProfileJob {
  readonly organizationId: string;
}

/** What an admin says about somebody whom they add. */
export interface WantedProfile {
  /** Made from the address when it is missing. */
  readonly handle?: string | undefined;
  readonly createsGroups?: boolean | undefined;
  readonly idempotencyKey?: string | undefined;
}

/**
 * What an organization keeps of its members, for the features that make, change and end memberships. Who may call it is for them to check.
 * Each call joins their transaction.
 */
@Injectable()
export class MemberProfiles {
  constructor(
    private readonly profiles: ProfileRepository,
    private readonly pictures: MemberPictures,
    private readonly outbox: Outbox,
    private readonly uow: UnitOfWork,
  ) {}

  /**
   * Gives a member a profile. Changes nothing when they have one, or are no member.
   *
   * @throws MemberHandleTakenError when somebody has the handle that was asked for.
   */
  async give(
    organizationId: string,
    userId: string,
    { handle, createsGroups = false, idempotencyKey }: WantedProfile = {},
  ): Promise<void> {
    await this.uow.runFor(organizationId, async () => {
      for (let tried = 0; tried < TRIES; tried += 1) {
        // oxlint-disable-next-line no-await-in-loop -- again only when somebody was faster
        const email = await this.profiles.addressWithoutProfile(
          organizationId,
          userId,
        );
        if (email === undefined) return;
        // oxlint-disable-next-line no-await-in-loop
        const chosen = handle ?? (await this.freeFor(organizationId, email));
        // oxlint-disable-next-line no-await-in-loop
        const isMade = await this.profiles.add(organizationId, {
          userId,
          handle: chosen,
          createsGroups,
          idempotencyKey,
        });
        if (isMade) return;
      }
      throw new MemberHandleTakenError();
    });
  }

  /** @throws MemberHandleTakenError when somebody else has the handle. */
  async change(
    organizationId: string,
    userId: string,
    changes: ProfileChanges,
  ): Promise<void> {
    await this.uow.runFor(organizationId, async () => {
      await this.give(organizationId, userId);
      if (!(await this.profiles.change(organizationId, userId, changes)))
        throw new MemberHandleTakenError();
    });
  }

  /**
   * The picture before is deleted. Of two changes at the same moment, one waits for the other.
   *
   * @param fileId - `null` takes the picture away.
   * @throws DomainError with `FILE_NOT_USABLE` or `FILE_NOT_READY` when the file can't be the picture of this person.
   */
  async changePicture(
    organizationId: string,
    userId: string,
    fileId: string | null,
  ): Promise<void> {
    await this.uow.runFor(organizationId, async () => {
      await this.give(organizationId, userId);
      const before = await this.profiles.holdPicture(organizationId, userId);
      if (before === (fileId ?? undefined)) return;
      if (fileId !== null)
        await this.pictures.use(organizationId, userId, fileId);
      await this.profiles.change(organizationId, userId, {
        pictureFileId: fileId,
      });
      if (before !== undefined)
        await this.pictures.release(organizationId, before);
    });
  }

  /** Since when somebody is a member, and which change of the recording they confirmed. Undefined for whoever isn't one. */
  async noticeReader(
    organizationId: string,
    userId: string,
  ): Promise<{ joinedAt: Date; confirmedAt?: Date } | undefined> {
    return this.uow.runFor(organizationId, async () =>
      this.profiles.noticeReader(organizationId, userId),
    );
  }

  /** Remembers which change of the recording somebody was told of. */
  async confirmRecording(
    organizationId: string,
    userId: string,
    changedAt: Date,
  ): Promise<void> {
    await this.uow.runFor(organizationId, async () => {
      await this.give(organizationId, userId);
      await this.profiles.confirmRecording(organizationId, userId, changedAt);
    });
  }

  /** Whom the same request added in the last 24 hours. */
  async addedWith(
    organizationId: string,
    idempotencyKey: string,
  ): Promise<string | undefined> {
    return this.uow.runFor(organizationId, async () =>
      this.profiles.findByKey(organizationId, idempotencyKey),
    );
  }

  /** With the membership. The picture goes too. */
  async remove(organizationId: string, userId: string): Promise<void> {
    await this.uow.runFor(organizationId, async () => {
      const picture = await this.profiles.remove(organizationId, userId);
      if (picture !== undefined)
        await this.pictures.release(organizationId, picture);
    });
  }

  /**
   * The same as `give`, in a job. For somebody who becomes a member in a transaction of the platform, which can't write to an organization.
   */
  async giveLater(organizationId: string, userId: string): Promise<void> {
    const data: MemberProfileJob = { organizationId };
    await this.outbox.add({
      kind: "job",
      name: GIVE_MEMBER_PROFILE,
      subject: userId,
      data,
    });
  }

  private async freeFor(
    organizationId: string,
    email: string,
  ): Promise<string> {
    const handle = handleOfAddress(email);
    const taken = await this.profiles.keysLike(organizationId, keyOf(handle));
    return firstFree(handle, new Set(taken));
  }
}
