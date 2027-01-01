import { Injectable } from "@nestjs/common";
import { AuditLog } from "@/shared/audit/audit-log.js";
import type { MemberCaller } from "@/shared/authentication/caller.js";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { ForbiddenError } from "@/shared/errors/shared-errors.js";
import { EventPublisher } from "@/shared/events/event-publisher.js";
import {
  ManagedListChanged,
  MemberLeft,
} from "../../../shared/integration-events.js";
import type { MemberRole } from "../../../shared/member-role.js";
import { OrganizationNotFoundError } from "../../../shared/organization.errors.js";
import { OneCustomer } from "../../customers/index.js";
import {
  MemberProfiles,
  type WantedProfile,
} from "../../member-profiles/index.js";
import { PeopleLimit } from "../../subscriptions/index.js";
import { refuseManaging } from "../domain/member-rules.js";
import {
  MemberExistsError,
  MemberNotFoundError,
} from "../domain/membership.errors.js";
import {
  type Member,
  MemberRepository,
  type NewMembership,
} from "./ports/member.repository.js";
import { OwnerMail } from "./ports/owner-mail.js";

/** How memberships begin and end, also for the area `authentication`, which lets people in. */
@Injectable()
export class Memberships {
  // oxlint-disable-next-line max-params -- Nest gives each by itself
  constructor(
    private readonly members: MemberRepository,
    private readonly profiles: MemberProfiles,
    private readonly oneCustomer: OneCustomer,
    private readonly peopleLimit: PeopleLimit,
    private readonly ownerMail: OwnerMail,
    private readonly audit: AuditLog,
    private readonly events: EventPublisher,
    private readonly uow: UnitOfWork,
  ) {}

  /**
   * One change of the members, while nobody else changes them: of two owners who demote each other at the same moment, one is refused.
   *
   * @throws OrganizationNotFoundError when it is gone.
   */
  async change<Result>(
    organizationId: string,
    work: () => Promise<Result>,
  ): Promise<Result> {
    return this.uow.runFor(organizationId, async () => {
      if (!(await this.members.lock(organizationId)))
        throw new OrganizationNotFoundError();
      return work();
    });
  }

  /**
   * What the caller is now: they may have been removed or got another role since the request was let in.
   *
   * @throws ForbiddenError when they aren't a member any more.
   */
  async roleOfCaller({
    id,
    organizationId,
  }: MemberCaller): Promise<MemberRole> {
    return this.uow.runFor(organizationId, async () => {
      const own = await this.members.find(organizationId, id);
      if (own === undefined) throw new ForbiddenError();
      return own.role;
    });
  }

  /** @param email - In small letters. */
  async hasAddress(organizationId: string, email: string): Promise<boolean> {
    return this.uow.runFor(organizationId, async () =>
      this.members.hasAddress(organizationId, email),
    );
  }

  /**
   * Only looks. `join` is what keeps the rules, when they really come.
   *
   * @param email - In small letters.
   * @throws MemberExistsError when they are in the organization.
   * @throws AccountInOtherCustomerError when they are in an organization of another customer.
   */
  async refuseNewcomer(organizationId: string, email: string): Promise<void> {
    await this.uow.runFor(organizationId, async () => {
      if (await this.members.hasAddress(organizationId, email))
        throw new MemberExistsError();
      await this.oneCustomer.refuseAddress(email, organizationId);
    });
  }

  /**
   * Somebody whom the caller may manage.
   *
   * @throws MemberNotFoundError when there is no such person in the organization of the caller.
   * @throws ForbiddenError when it is an owner and the caller isn't one.
   */
  async findManaged(caller: MemberCaller, userId: string): Promise<Member> {
    const { organizationId } = caller;
    return this.uow.runFor(organizationId, async () => {
      const member = await this.members.find(organizationId, userId);
      if (member === undefined) throw new MemberNotFoundError();
      refuseManaging(await this.roleOfCaller(caller), member.role);
      return member;
    });
  }

  /**
   * Whether the caller may make somebody a member with this role.
   *
   * @throws ForbiddenError when it is an owner and the caller isn't one, or when the caller manages nobody any more.
   */
  async refuseRole(caller: MemberCaller, role: MemberRole): Promise<void> {
    refuseManaging(await this.roleOfCaller(caller), role);
  }

  /** Who joined with this key in the last 24 hours and is still here. */
  async joinedWith(
    organizationId: string,
    idempotencyKey: string,
  ): Promise<Member | undefined> {
    return this.uow.runFor(organizationId, async () => {
      const id = await this.profiles.addedWith(organizationId, idempotencyKey);
      return id === undefined
        ? undefined
        : this.members.find(organizationId, id);
    });
  }

  /**
   * Makes somebody a member. Inside `change`. The caller checks who may, and writes the audit log.
   *
   * @throws AccountInOtherCustomerError when they are in an organization of another customer.
   * @throws MemberExistsError when they are in this one.
   * @throws MemberHandleTakenError when somebody has the handle that was asked for.
   * @throws PlanLimitReachedError when the plan has no place for one more person.
   * @throws SubscriptionEndedError when the plan has ended.
   */
  async join(
    membership: NewMembership,
    profile: WantedProfile = {},
  ): Promise<Member> {
    const { organizationId, userId } = membership;
    await this.oneCustomer.enterOrganization(userId, organizationId);
    await this.peopleLimit.takePlace(organizationId, userId);
    if (!(await this.members.add(membership))) throw new MemberExistsError();
    await this.profiles.give(organizationId, userId, profile);
    const member = await this.members.find(organizationId, userId);
    if (member === undefined) throw new MemberNotFoundError();
    if (member.role === "OWNER")
      await this.ownerMail.tellOwners({ organizationId, newOwnerId: userId });
    await this.listChanged(organizationId, "MEMBERS");
    return member;
  }

  /** Ends a membership with everything that only counts for members. Inside `change`. */
  async end(
    organizationId: string,
    member: Member,
    action: "member.removed" | "member.left",
  ): Promise<void> {
    const { membershipId, userId, role } = member;
    await this.cancelInvitationsOf(organizationId, userId);
    await this.profiles.remove(organizationId, userId);
    await this.members.remove(organizationId, userId);
    await this.audit.record({
      action,
      target: { type: "member", id: membershipId },
      metadata: { userId, role },
    });
    await this.events.publishReliably([
      new MemberLeft(organizationId, userId, new Date().toISOString()),
    ]);
  }

  /** The open invitations of somebody who may not invite any more. Inside `change`. */
  async cancelInvitationsOf(
    organizationId: string,
    userId: string,
  ): Promise<void> {
    const ids = await this.members.cancelInvitationsOf(organizationId, userId);
    for (const id of ids)
      // oxlint-disable-next-line no-await-in-loop -- one transaction has one connection
      await this.audit.record({
        action: "invitation.revoked",
        target: { type: "invitation", id },
        metadata: { invitedBy: userId },
      });
    if (ids.length > 0) await this.invitationsChanged(organizationId);
  }

  /** The open invitations aren't what they were: owners and admins hear of it. Inside `change`. */
  async invitationsChanged(organizationId: string): Promise<void> {
    await this.listChanged(organizationId, "INVITATIONS");
  }

  private async listChanged(
    organizationId: string,
    list: ManagedListChanged["list"],
  ): Promise<void> {
    await this.events.publishReliably([
      new ManagedListChanged(organizationId, list, new Date().toISOString()),
    ]);
  }
}
