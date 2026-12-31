import { Injectable } from "@nestjs/common";
import { Customers } from "@/contexts/organizations/index.js";
import type { Page } from "@/shared/http/page.js";
import {
  CustomerBook,
  type CustomerOrder,
  type CustomerQuery,
  type CustomerRecord,
} from "../../../application/ports/customer-book.js";
import type { CustomerChanges } from "../../../domain/customer.js";

/** Asks the area `organizations`. */
@Injectable()
export class OrganizationsCustomerBook extends CustomerBook {
  constructor(private readonly customers: Customers) {
    super();
  }

  async list(query: CustomerQuery): Promise<Page<CustomerRecord>> {
    return this.customers.list(query);
  }

  async find(id: string): Promise<CustomerRecord | undefined> {
    return this.customers.find(id);
  }

  async findAndHold(id: string): Promise<CustomerRecord | undefined> {
    return this.customers.findAndHold(id);
  }

  async change(id: string, changes: CustomerChanges): Promise<void> {
    await this.customers.change(id, changes);
  }

  async madeWith(idempotencyKey: string): Promise<string | undefined> {
    return this.customers.madeWith(idempotencyKey);
  }

  async make(
    order: CustomerOrder,
    makeOwner: (organizationId: string) => Promise<string>,
  ): Promise<{ id: string; organizationId: string }> {
    return this.customers.make(order, makeOwner);
  }
}
