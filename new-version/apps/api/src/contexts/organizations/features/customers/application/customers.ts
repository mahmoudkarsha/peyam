import { randomUUIDv7 } from "node:crypto";
import { Injectable } from "@nestjs/common";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import type { Page } from "@/shared/http/page.js";
import { OrganizationSlugTakenError } from "../../../shared/organization.errors.js";
import { MemberProfiles } from "../../member-profiles/index.js";
import { type Beginning, Subscriptions } from "../../subscriptions/index.js";
import {
  type CustomerOrder,
  type CustomerRecord,
  CustomerRepository,
  type CustomerTerms,
  type ListQuery,
} from "./ports/customer.repository.js";

/**
 * The customers of the platform, for the area `operations`. That a super admin asks, the rules for a change and the audit log are for that
 * area. Each call joins the transaction of the caller, so that a change and its entry are saved together.
 */
@Injectable()
export class Customers {
  constructor(
    private readonly customers: CustomerRepository,
    private readonly profiles: MemberProfiles,
    private readonly subscriptions: Subscriptions,
    private readonly uow: UnitOfWork,
  ) {}

  async list(query: ListQuery): Promise<Page<CustomerRecord>> {
    return this.uow.run(async () => this.customers.list(query));
  }

  async find(id: string): Promise<CustomerRecord | undefined> {
    return this.uow.run(async () => this.customers.find(id));
  }

  /** The same, and nobody else changes it until the caller's transaction ends. */
  async findAndHold(id: string): Promise<CustomerRecord | undefined> {
    return this.uow.run(async () => {
      await this.customers.hold(id);
      return this.customers.find(id);
    });
  }

  async change(id: string, changes: Partial<CustomerTerms>): Promise<void> {
    await this.uow.run(async () => this.customers.change(id, changes));
  }

  /** The customer that was made with this key. Whoever sends the same key at the same moment waits for the end of the transaction. */
  async madeWith(idempotencyKey: string): Promise<string | undefined> {
    return this.uow.run(async () => {
      await this.customers.lockKey(idempotencyKey);
      return this.customers.idMadeWith(idempotencyKey);
    });
  }

  /**
   * Makes a customer, its subscription, its first organization and the owner's membership.
   *
   * @param makeOwner - Makes the owner's account. The organization is there already, because it vouches for the address.
   * @throws OrganizationSlugTakenError, PlanNotFoundError, PlanRetiredError
   */
  async make(
    { planId, paidUntil, ...order }: CustomerOrder & Beginning,
    makeOwner: (organizationId: string) => Promise<string>,
  ): Promise<{ id: string; organizationId: string; ownerId: string }> {
    return this.uow.run(async () => {
      const id = randomUUIDv7();
      const organizationId = randomUUIDv7();
      if (!(await this.customers.add({ ...order, id, organizationId })))
        throw new OrganizationSlugTakenError();
      await this.subscriptions.begin(id, { planId, paidUntil });
      const ownerId = await makeOwner(organizationId);
      await this.customers.giveOwner(id, organizationId, ownerId);
      await this.profiles.giveLater(organizationId, ownerId);
      return { id, organizationId, ownerId };
    });
  }
}
