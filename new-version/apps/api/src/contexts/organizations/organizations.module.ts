import { Module } from "@nestjs/common";
import { AuditLogModule } from "./features/audit-log/index.js";
import { CustomersModule } from "./features/customers/index.js";
import { DataDeletionModule } from "./features/data-deletion/index.js";
import { MemberProfilesModule } from "./features/member-profiles/index.js";
import { MembersModule } from "./features/members/index.js";
import { OrganizationCreationModule } from "./features/organization-creation/index.js";
import { OrganizationSettingsModule } from "./features/organization-settings/index.js";
import { OrganizationStandingModule } from "./features/organization-standing/index.js";
import { SubscriptionsModule } from "./features/subscriptions/index.js";

/** The customers' organizations and the record of who changed what. It imports the modules of its features, and exports only what other areas may ask. */
@Module({
  imports: [
    AuditLogModule,
    OrganizationStandingModule,
    CustomersModule,
    OrganizationCreationModule,
    MemberProfilesModule,
    MembersModule,
    OrganizationSettingsModule,
    DataDeletionModule,
    SubscriptionsModule,
  ],
  exports: [
    AuditLogModule,
    OrganizationStandingModule,
    CustomersModule,
    MemberProfilesModule,
    MembersModule,
    OrganizationSettingsModule,
    DataDeletionModule,
    SubscriptionsModule,
  ],
})
export class OrganizationsAreaModule {}
