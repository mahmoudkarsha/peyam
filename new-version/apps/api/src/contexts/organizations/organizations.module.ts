import { Module } from "@nestjs/common";
import { AuditLogModule } from "./features/audit-log/index.js";
import { CustomersModule } from "./features/customers/index.js";
import { DataDeletionModule } from "./features/data-deletion/index.js";
import { OrganizationCreationModule } from "./features/organization-creation/index.js";
import { OrganizationStandingModule } from "./features/organization-standing/index.js";

/** The customers' organizations and the record of who changed what. It imports the modules of its features, and exports only what other areas may ask. */
@Module({
  imports: [
    AuditLogModule,
    OrganizationStandingModule,
    CustomersModule,
    OrganizationCreationModule,
    DataDeletionModule,
  ],
  exports: [
    AuditLogModule,
    OrganizationStandingModule,
    CustomersModule,
    DataDeletionModule,
  ],
})
export class OrganizationsAreaModule {}
