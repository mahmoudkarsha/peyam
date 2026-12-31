import { Module } from "@nestjs/common";
import { DbCustomerRepository } from "./adapters/driven/persistence/db-customer.repository.js";
import { DbOrganizationListRepository } from "./adapters/driven/persistence/db-organization-list.repository.js";
import { Customers } from "./application/customers.js";
import { OrganizationsOfPlatform } from "./application/organizations-of-platform.js";
import { CustomerRepository } from "./application/ports/customer.repository.js";
import { OrganizationListRepository } from "./application/ports/organization-list.repository.js";

/** Binds the ports of the customers to their adapters. */
@Module({
  providers: [
    Customers,
    OrganizationsOfPlatform,
    { provide: CustomerRepository, useClass: DbCustomerRepository },
    {
      provide: OrganizationListRepository,
      useClass: DbOrganizationListRepository,
    },
  ],
  exports: [Customers, OrganizationsOfPlatform],
})
export class CustomersModule {}
