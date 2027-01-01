import { Injectable } from "@nestjs/common";
import { AuditLog } from "@/shared/audit/audit-log.js";
import type { MemberCaller } from "@/shared/authentication/caller.js";
import { LoginChanges } from "@/shared/authentication/login-changes.js";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import {
  ForbiddenError,
  ValidationFailedError,
} from "@/shared/errors/shared-errors.js";
import { EventPublisher } from "@/shared/events/event-publisher.js";
import { cursorOf, type Page, readCursor } from "@/shared/http/page.js";
import { MemberRoleChanged } from "../../../shared/integration-events.js";
import { isManager, type MemberRole } from "../../../shared/member-role.js";
import { OrganizationNotFoundError } from "../../../shared/organization.errors.js";
import { MemberProfiles } from "../../member-profiles/index.js";
import { keepAnOwner, refuseManaging } from "../domain/member-rules.js";
import {
  MemberIsSelfError,
  MemberNotFoundError,
} from "../domain/membership.errors.js";
import { Memberships } from "./memberships.js";
import { type Member, MemberRepository } from "./ports/member.repository.js";
import { OwnerMail } from "./ports/owner-mail.js";

/** Which members somebody asks for. */
export interface MemberSearch {
  readonly search?: string | undefined;
  readonly role?: MemberRole | undefined;
  readonly limit: number;
  readonly cursor?: string | undefined;
}

/** What an owner or admin changes about somebody. What is missing stays. */
export interface MemberChanges {
  readonly handle?: string | undefined;
  readonly role?: MemberRole | undefined;
  readonly createsGroups?: boolean | undefined;
}

/** The members of the active organization: who they are, what they may do, and how they go. */
@Injectable()
export class MemberService {
  // oxlint-disable-next-line max-params -- Nest gives each by itself
  constructor(
    private readonly members: MemberRepository,
    private readonly memberships: Memberships,
    private readonly profiles: MemberProfiles,
    private readonly logins: LoginChanges,
    private readonly ownerMail: OwnerMail,
    private readonly audit: AuditLog,
    private readonly events: EventPublisher,
    private readonly uow: UnitOfWork,
  ) {}

  async list(
    { organizationId }: MemberCaller,
    { search, role, limit, cursor }: MemberSearch,
  ): Promise<Page<Member>> {
    const after =
      cursor === undefined ? undefined : readCursor(cursor, ["text", "id"]);
    const found = await this.uow.runFor(organizationId, async () =>
      this.members.list(organizationId, {
        search,
        role,
        after,
        limit: limit + 1,
      }),
    );
    const page = found.slice(0, limit);
    const last = page.at(-1);
    return {
      items: page.map(({ member }) => member),
      ...(found.length > limit && last !== undefined
        ? { nextCursor: cursorOf(last.place, last.member.userId) }
        : {}),
    };
  }

  /** @throws MemberNotFoundError when there is no such person here. */
  async get({ organizationId }: MemberCaller, userId: string): Promise<Member> {
    return this.uow.runFor(organizationId, async () =>
      this.find(organizationId, userId),
    );
  }

  /**
   * @throws MemberNotFoundError when there is no such person here.
   * @throws ForbiddenError when an admin changes an owner, or makes one.
   * @throws ValidationFailedError when nothing is sent.
   * @throws LastOwnerError when nobody would be an owner any more.
   * @throws MemberHandleTakenError when somebody else has the handle.
   */
  async change(
    caller: MemberCaller,
    userId: string,
    { role, ...profile }: MemberChanges,
  ): Promise<Member> {
    const { organizationId } = caller;
    return this.memberships.change(organizationId, async () => {
      const member = await this.memberships.findManaged(caller, userId);
      if (role !== undefined)
        refuseManaging(await this.memberships.roleOfCaller(caller), role);
      const fields = Object.entries(profile)
        .filter(([, value]) => value !== undefined)
        .map(([field]) => field);
      if (role === undefined && fields.length === 0)
        throw new ValidationFailedError([{ field: "body", code: "REQUIRED" }]);
      if (role !== undefined && role !== member.role)
        await this.changeRole(organizationId, member, role);
      if (fields.length > 0) {
        await this.profiles.change(organizationId, userId, profile);
        await this.audit.record({
          action: "member.changed",
          target: { type: "member", id: member.membershipId },
          metadata: { userId, fields, createsGroups: profile.createsGroups },
        });
      }
      return this.find(organizationId, userId);
    });
  }

  /**
   * @throws MemberNotFoundError when there is no such person here.
   * @throws MemberIsSelfError for oneself: that is `leave`.
   * @throws ForbiddenError when an admin removes an owner.
   * @throws LastOwnerError when nobody would be an owner any more.
   */
  async remove(caller: MemberCaller, userId: string): Promise<void> {
    const { organizationId } = caller;
    await this.memberships.change(organizationId, async () => {
      if (userId === caller.id) throw new MemberIsSelfError();
      const member = await this.memberships.findManaged(caller, userId);
      await this.keepAnOwner(organizationId, member.role);
      await this.memberships.end(organizationId, member, "member.removed");
    });
    await this.shutOut(userId);
  }

  /**
   * @throws OrganizationNotFoundError when it isn't the active organization of the caller.
   * @throws LastOwnerError when they are its only owner.
   */
  async leave(caller: MemberCaller, id: string): Promise<void> {
    if (id !== caller.organizationId) throw new OrganizationNotFoundError();
    await this.memberships.change(id, async () => {
      const own = await this.members.find(id, caller.id);
      if (own === undefined) throw new ForbiddenError();
      await this.keepAnOwner(id, own.role);
      await this.memberships.end(id, own, "member.left");
    });
    await this.shutOut(caller.id);
  }

  /** `MemberLeft` does it too, but as a job, and until then an open connection would still hear everything. */
  private async shutOut(userId: string): Promise<void> {
    await this.logins.tell({ userId });
  }

  private async changeRole(
    organizationId: string,
    { membershipId, userId, role: before }: Member,
    role: MemberRole,
  ): Promise<void> {
    await this.keepAnOwner(organizationId, before);
    await this.members.setRole(organizationId, userId, role);
    if (!isManager(role))
      await this.memberships.cancelInvitationsOf(organizationId, userId);
    if (role === "OWNER")
      await this.ownerMail.tellOwners({ organizationId, newOwnerId: userId });
    await this.audit.record({
      action: "member.role-changed",
      target: { type: "member", id: membershipId },
      metadata: { userId, role },
      before: { role: before },
    });
    await this.events.publishReliably([
      new MemberRoleChanged(organizationId, userId, new Date().toISOString()),
    ]);
  }

  private async keepAnOwner(
    organizationId: string,
    role: MemberRole,
  ): Promise<void> {
    keepAnOwner(role, await this.members.countOwners(organizationId));
  }

  private async find(organizationId: string, userId: string): Promise<Member> {
    const member = await this.members.find(organizationId, userId);
    if (member === undefined) throw new MemberNotFoundError();
    return member;
  }
}
