import { Injectable } from "@nestjs/common";
import type { PersonCaller } from "@/shared/authentication/caller.js";
import { UnitOfWork } from "@/shared/database/unit-of-work.js";
import type { Locale } from "@/shared/languages/locale.js";
import { ownKey } from "../../../shared/own-key.js";
import { ConsoleLog } from "../../../shared/console-log.js";
import {
  type OwnerAccess,
  temporaryPasswordFor,
} from "../domain/owner-access.js";
import { CustomerBook } from "./ports/customer-book.js";
import { OwnerAccounts } from "./ports/owner-accounts.js";

/** What a super admin sends to make a customer. */
export interface CustomerValues {
  readonly name: string;
  readonly organizationName: string;
  readonly organizationSlug: string;
  readonly ownerName: string;
  /** In small letters. */
  readonly ownerEmail: string;
  readonly ownerLocale: Locale;
  readonly access: OwnerAccess;
  readonly temporaryPassword?: string;
  readonly maxOrganizations?: number;
  /** Missing: the default plan. */
  readonly planId?: string;
  /** Missing: a trial. */
  readonly paidUntil?: Date;
}

/** A new customer: the customer, its first organization, the owner's account and the membership, all of it or nothing. */
@Injectable()
export class CustomerCreation {
  constructor(
    private readonly customers: CustomerBook,
    private readonly owners: OwnerAccounts,
    private readonly log: ConsoleLog,
    private readonly uow: UnitOfWork,
  ) {}

  /**
   * The ID of the new customer, or of the one that was made with this key.
   *
   * @throws DomainError with `ACCOUNT_EXISTS`, `ORGANIZATION_SLUG_TAKEN`, `PLAN_NOT_FOUND` or `PLAN_RETIRED`
   */
  async create(
    caller: PersonCaller,
    values: CustomerValues,
    idempotencyKey?: string,
  ): Promise<string> {
    const password = temporaryPasswordFor(
      values.access,
      values.temporaryPassword,
    );
    const passwordHash =
      password === undefined ? undefined : await this.owners.hash(password);
    const key = ownKey(caller, idempotencyKey);
    const { id, ownerId } = await this.uow.run(async () => {
      const before =
        key === undefined ? undefined : await this.customers.madeWith(key);
      return before === undefined
        ? this.make(values, passwordHash, key)
        : { id: before, ownerId: undefined };
    });
    if (ownerId !== undefined)
      await this.owners.tellMade({ id: ownerId, email: values.ownerEmail });
    return id;
  }

  private async make(
    values: CustomerValues,
    passwordHash: string | undefined,
    idempotencyKey: string | undefined,
  ): Promise<{ id: string; ownerId: string }> {
    const { name, organizationName, organizationSlug, access } = values;
    const { maxOrganizations = 1 } = values;
    let ownerId = "";
    const { id, organizationId } = await this.customers.make(
      {
        name,
        maxOrganizations,
        organizationName,
        organizationSlug,
        idempotencyKey,
        planId: values.planId,
        paidUntil: values.paidUntil,
      },
      async (vouchedBy) => {
        ownerId = await this.owners.make({
          name: values.ownerName,
          email: values.ownerEmail,
          locale: values.ownerLocale,
          organizationId: vouchedBy,
          passwordHash,
        });
        return ownerId;
      },
    );
    if (access === "INVITATION")
      await this.owners.invite(ownerId, organizationName);
    await this.log.record({
      action: "customer.created",
      target: { type: "customer", id },
      metadata: { organizationId, access, maxOrganizations },
    });
    return { id, ownerId };
  }
}
