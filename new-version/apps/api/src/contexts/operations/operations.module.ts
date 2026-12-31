import { Module } from "@nestjs/common";
import { CustomerOrganizationsModule } from "./features/customer-organizations/index.js";
import { CustomersModule } from "./features/customers/index.js";
import { JobsAndReportsModule } from "./features/jobs-and-reports/index.js";
import { OperatorSettingsFeatureModule } from "./features/operator-settings/index.js";

/** What we do ourselves for all customers, in the operations console. It imports the modules of its features, and exports only what other areas may ask. */
@Module({
  imports: [
    CustomersModule,
    CustomerOrganizationsModule,
    JobsAndReportsModule,
    OperatorSettingsFeatureModule,
  ],
})
export class OperationsAreaModule {}
