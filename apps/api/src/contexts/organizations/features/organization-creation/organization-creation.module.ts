import { Module } from "@nestjs/common";
import { CustomersModule } from "../customers/index.js";
import { MemberProfilesModule } from "../member-profiles/index.js";
import { OrganizationStandingModule } from "../organization-standing/index.js";
import { SubscriptionsModule } from "../subscriptions/index.js";
import { DbCustomerPlaces } from "./adapters/driven/persistence/db-customer-places.js";
import { DbOrganizationRepository } from "./adapters/driven/persistence/db-organization.repository.js";
import { OrganizationCreationController } from "./adapters/driving/web/organization-creation.controller.js";
import { OrganizationCreation } from "./application/organization-creation.js";
import { CustomerPlaces } from "./application/ports/customer-places.js";
import { OrganizationRepository } from "./application/ports/organization.repository.js";

/** Binds every port to its adapter (DES-HEX-02c). */
@Module({
  imports: [
    CustomersModule,
    MemberProfilesModule,
    OrganizationStandingModule,
    SubscriptionsModule,
  ],
  controllers: [OrganizationCreationController],
  providers: [
    OrganizationCreation,
    { provide: OrganizationRepository, useClass: DbOrganizationRepository },
    { provide: CustomerPlaces, useClass: DbCustomerPlaces },
  ],
})
export class OrganizationCreationModule {}
