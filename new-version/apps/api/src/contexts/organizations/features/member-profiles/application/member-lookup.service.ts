import { Injectable } from "@nestjs/common";
import { AuditLog } from "@/shared/audit/audit-log.js";
import type { MemberCaller } from "@/shared/authentication/caller.js";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import {
  NoOrganizationError,
  ValidationFailedError,
} from "@/shared/errors/shared-errors.js";
import { type Page, pageOf } from "@/shared/http/page.js";
import { keyOf } from "../domain/handle.js";
import { MemberProfiles } from "./member-profiles.js";
import {
  type MemberProfile,
  ProfileRepository,
} from "./ports/profile.repository.js";

/** Whom somebody looks for. */
export interface Wanted {
  readonly handle?: string | undefined;
  readonly userIds?: readonly string[] | undefined;
  readonly limit: number;
  readonly cursor?: string | undefined;
}

/** What somebody changes about themselves. `null` removes it, and so does an empty text. */
export interface OwnChanges {
  readonly bio?: string | null | undefined;
  readonly pictureFileId?: string | null | undefined;
}

/** What members see of each other, and what they say about themselves. */
@Injectable()
export class MemberLookupService {
  constructor(
    private readonly profiles: ProfileRepository,
    private readonly changes: MemberProfiles,
    private readonly audit: AuditLog,
    private readonly uow: UnitOfWork,
  ) {}

  /**
   * People by their whole handle or their IDs. Who isn't a member here is left out.
   *
   * @throws ValidationFailedError without either: only owners and admins see everybody.
   */
  async find(
    { organizationId }: MemberCaller,
    { handle, userIds, limit, cursor }: Wanted,
  ): Promise<Page<MemberProfile>> {
    if (handle === undefined && userIds === undefined)
      throw new ValidationFailedError([{ field: "handle", code: "REQUIRED" }]);
    const found = await this.uow.runFor(organizationId, async () =>
      this.profiles.find(organizationId, {
        handleKey: handle === undefined ? undefined : keyOf(handle),
        userIds,
        limit: limit + 1,
        cursor,
      }),
    );
    const page = pageOf(
      found.map((profile) => ({ id: profile.userId, profile })),
      limit,
    );
    return { ...page, items: page.items.map(({ profile }) => profile) };
  }

  async own({ id, organizationId }: MemberCaller): Promise<MemberProfile> {
    return this.uow.runFor(organizationId, async () => {
      const [found] = await this.profiles.find(organizationId, {
        userIds: [id],
        limit: 1,
      });
      // Removed since the request was let in.
      if (found === undefined) throw new NoOrganizationError();
      return found;
    });
  }

  /**
   * @throws ValidationFailedError when nothing is sent.
   * @throws DomainError with `FILE_NOT_USABLE` or `FILE_NOT_READY` for a picture that can't be used.
   */
  async changeOwn(
    caller: MemberCaller,
    { bio, pictureFileId }: OwnChanges,
  ): Promise<MemberProfile> {
    if (bio === undefined && pictureFileId === undefined)
      throw new ValidationFailedError([{ field: "body", code: "REQUIRED" }]);
    return this.uow.runFor(caller.organizationId, async () => {
      await this.own(caller);
      if (pictureFileId !== undefined)
        await this.changes.changePicture(
          caller.organizationId,
          caller.id,
          pictureFileId,
        );
      if (bio !== undefined)
        await this.changes.change(caller.organizationId, caller.id, {
          bio: bio === "" ? null : bio,
        });
      const fields = [
        ...(bio === undefined ? [] : ["bio"]),
        ...(pictureFileId === undefined ? [] : ["pictureFileId"]),
      ];
      await this.audit.record({
        action: "member-profile.changed",
        target: { type: "user", id: caller.id },
        metadata: { fields },
      });
      return this.own(caller);
    });
  }
}
