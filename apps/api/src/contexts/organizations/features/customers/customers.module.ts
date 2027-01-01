import { Module } from "@nestjs/common";
import { MemberProfilesModule } from "../member-profiles/index.js";
import { SubscriptionsModule } from "../subscriptions/index.js";
import { DbCustomerRepository } from "./adapters/driven/persistence/db-customer.repository.js";
import { DbOrganizationListRepository } from "./adapters/driven/persistence/db-organization-list.repository.js";
import { DbPersonCustomers } from "./adapters/driven/persistence/db-person-customers.js";
import { Customers } from "./application/customers.js";
import { OneCustomer } from "./application/one-customer.js";
import { OrganizationsOfPlatform } from "./application/organizations-of-platform.js";
import { CustomerRepository } from "./application/ports/customer.repository.js";
import { OrganizationListRepository } from "./application/ports/organization-list.repository.js";
import { PersonCustomers } from "./application/ports/person-customers.js";

/** Binds the ports of the customers to their adapters. */
@Module({
  imports: [MemberProfilesModule, SubscriptionsModule],
  providers: [
    Customers,
    OneCustomer,
    OrganizationsOfPlatform,
    { provide: CustomerRepository, useClass: DbCustomerRepository },
    { provide: PersonCustomers, useClass: DbPersonCustomers },
    {
      provide: OrganizationListRepository,
      useClass: DbOrganizationListRepository,
    },
  ],
  exports: [Customers, OneCustomer, OrganizationsOfPlatform],
})
export class CustomersModule {}
