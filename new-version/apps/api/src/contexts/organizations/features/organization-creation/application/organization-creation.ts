import { randomUUIDv7 } from "node:crypto";
import { Injectable } from "@nestjs/common";
import { AuditLog } from "@/shared/audit/audit-log.js";
import type { PersonCaller } from "@/shared/authentication/caller.js";
import { SignUps } from "@/shared/authentication/sign-ups.js";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import { ForbiddenError } from "@/shared/errors/shared-errors.js";
import { OrganizationSlugTakenError } from "../../../shared/organization.errors.js";
import { OneCustomer } from "../../customers/index.js";
import { MemberProfiles } from "../../member-profiles/index.js";
import { OrganizationSuspensions } from "../../organization-standing/index.js";
import { PeopleLimit, Subscriptions } from "../../subscriptions/index.js";
import { assertMayCreateOrganization } from "../domain/further-organization.js";
import {
  OrganizationLimitReachedError,
  OwnsSuspendedOrganizationError,
  RegistrationDisabledError,
} from "../domain/organization-creation.errors.js";
import { CustomerPlaces } from "./ports/customer-places.js";
import {
  type Maker,
  type NewOrganization,
  OrganizationRepository,
} from "./ports/organization.repository.js";

/** What somebody sends to make an organization. */
export interface OrganizationValues {
  readonly name: string;
  readonly slug: string;
}

/** A further organization, or the first one of somebody who signed up (OPS-CUST-03). */
@Injectable()
export class OrganizationCreation {
  // oxlint-disable-next-line max-params -- Nest gives each by itself
  constructor(
    private readonly organizations: OrganizationRepository,
    private readonly customers: CustomerPlaces,
    private readonly oneCustomer: OneCustomer,
    private readonly profiles: MemberProfiles,
    private readonly suspensions: OrganizationSuspensions,
    private readonly subscriptions: Subscriptions,
    private readonly people: PeopleLimit,
    private readonly signUps: SignUps,
    private readonly audit: AuditLog,
    private readonly uow: UnitOfWork,
  ) {}

  /**
   * @throws ForbiddenError for a member of an organization who isn't its owner.
   * @throws AccountInOtherCustomerError when they joined one of another customer at the same moment.
   * @throws OwnsSuspendedOrganizationError also when their customer is deleted.
   * @throws RegistrationDisabledError when it would be a new customer, and nobody may become one now.
   * @throws SubscriptionEndedError, PlanLimitReachedError
   * @throws OrganizationLimitReachedError when the customer has as many as they may.
   * @throws OrganizationSlugTakenError when another organization has the slug.
   */
  async create(
    caller: PersonCaller,
    values: OrganizationValues,
    idempotencyKey?: string,
  ): Promise<NewOrganization> {
    // Only a super admin has this permission.
    const isSuperAdmin = caller.permissions.includes("customer:create");
    const maker = await this.uow.run(async () =>
      this.organizations.maker(caller.id),
    );
    await this.refuseWhoMayNot(caller, maker, isSuperAdmin);
    const id = randomUUIDv7();
    // For the new organization, so that the entry of the audit log is one of its own.
    return this.uow.runFor(id, async () => {
      // Before the key and the customer are looked up, or two requests would make two of them.
      await this.organizations.lockMaker(caller.id);
      const before = await this.madeWith(caller.id, idempotencyKey);
      if (before !== undefined) return before;
      const customerId = await this.customerFor(caller, maker, isSuperAdmin);
      await this.oneCustomer.enter(caller.id, customerId);
      await this.people.takePlaceAt(customerId, caller.id);
      if (!(await this.customers.takePlace(customerId, isSuperAdmin)))
        throw new OrganizationLimitReachedError(
          await this.customers.nextRemovalDay(customerId),
        );
      const made = await this.organizations.add({
        id,
        customerId,
        ownerUserId: caller.id,
        ...values,
        idempotencyKey,
      });
      // The transaction is rolled back, and with it the place.
      if (made === undefined) throw new OrganizationSlugTakenError();
      await this.profiles.give(id, caller.id);
      await this.audit.record({
        action: "organization.created",
        target: { type: "organization", id },
        metadata: { customerId },
      });
      return made;
    });
  }

  private async refuseWhoMayNot(
    { organizationId, permissions }: PersonCaller,
    { ownedOrganizationIds, isMember }: Maker,
    isSuperAdmin: boolean,
  ): Promise<void> {
    assertMayCreateOrganization({
      isSuperAdmin,
      isNotOwnerOfActive:
        organizationId !== undefined &&
        !permissions.includes("organization:create"),
      isOnlyMember: isMember && ownedOrganizationIds.length === 0,
      ownsSuspended:
        !isSuperAdmin && (await this.isAnySuspended(ownedOrganizationIds)),
    });
  }

  private async isAnySuspended(ids: readonly string[]): Promise<boolean> {
    const found = await Promise.all(
      ids.map(async (id) => this.suspensions.suspensionOf(id)),
    );
    return found.some((suspension) => suspension !== undefined);
  }

  private async madeWith(
    userId: string,
    key: string | undefined,
  ): Promise<NewOrganization | undefined> {
    if (key === undefined) return undefined;
    return this.organizations.findByIdempotencyKey(userId, key);
  }

  /** The one of the active organization; else their own, which somebody who has none gets now. */
  private async customerFor(
    { id: userId, organizationId }: PersonCaller,
    maker: Maker,
    isSuperAdmin: boolean,
  ): Promise<string> {
    const known =
      organizationId === undefined
        ? await this.customers.idOfOwner(userId)
        : await this.customers.idOfOrganization(organizationId);
    if (known !== undefined) {
      // One that we closed: a new organization would open it again.
      if (await this.customers.isDeleted(known))
        throw new OwnsSuspendedOrganizationError();
      return known;
    }
    if (!isSuperAdmin) await this.refuseNewCustomer(userId, maker);
    const id = randomUUIDv7();
    await this.customers.addForOwner(id, maker.name, userId);
    await this.subscriptions.begin(id);
    return id;
  }

  /** An account alone isn't enough: somebody who was added to an organization and removed again has one too. */
  private async refuseNewCustomer(
    userId: string,
    { isVerified }: Maker,
  ): Promise<void> {
    if (!(await this.signUps.mayBecomeCustomer(userId)))
      throw new RegistrationDisabledError();
    if (!isVerified) throw new ForbiddenError();
  }
}
