import { Injectable } from "@nestjs/common";
import { mapPage, type Page } from "@/shared/http/page.js";
import { CustomerNotFoundError } from "../domain/customer.errors.js";
import {
  CustomerBook,
  type CustomerQuery,
  type CustomerRecord,
  type OrganizationRecord,
} from "./ports/customer-book.js";
import { Suspensions } from "./ports/suspensions.js";

/** A customer with what is suspended. */
export type CustomerView = Omit<CustomerRecord, "organizations"> & {
  readonly organizations: readonly (OrganizationRecord & {
    readonly suspendedAt?: Date | undefined;
  })[];
};

/** The customers, for a super admin to look at. */
@Injectable()
export class CustomerDirectory {
  constructor(
    private readonly customers: CustomerBook,
    private readonly suspensions: Suspensions,
  ) {}

  async list(query: CustomerQuery): Promise<Page<CustomerView>> {
    const page = await this.customers.list(query);
    const since = await this.suspensionsOf(page.items);
    return mapPage(page, (customer) => withSuspensions(customer, since));
  }

  /** @throws CustomerNotFoundError */
  async get(id: string): Promise<CustomerView> {
    const customer = await this.customers.find(id);
    if (customer === undefined) throw new CustomerNotFoundError();
    return withSuspensions(customer, await this.suspensionsOf([customer]));
  }

  private async suspensionsOf(
    customers: readonly CustomerRecord[],
  ): Promise<ReadonlyMap<string, Date>> {
    return this.suspensions.since(
      customers.flatMap(({ organizations }) => organizations.map((o) => o.id)),
    );
  }
}

function withSuspensions(
  customer: CustomerRecord,
  since: ReadonlyMap<string, Date>,
): CustomerView {
  const organizations = customer.organizations.map((organization) => ({
    ...organization,
    suspendedAt: since.get(organization.id),
  }));
  return { ...customer, organizations };
}
