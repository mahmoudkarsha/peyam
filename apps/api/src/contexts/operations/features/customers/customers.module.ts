import { Module } from "@nestjs/common";
import {
  AuthenticationAreaModule,
  PlatformAccounts,
} from "@/contexts/authentication/index.js";
import {
  CustomerDeletion,
  OrganizationsAreaModule,
} from "@/contexts/organizations/index.js";
import { ConsoleLog } from "../../shared/console-log.js";
import { FirstVisit } from "../../shared/first-visit.js";
import { DirectoryOwnerAccounts } from "./adapters/driven/authentication/directory-owner-accounts.js";
import { OrganizationsCustomerBook } from "./adapters/driven/organizations/organizations-customer-book.js";
import { OrganizationsSuspensions } from "./adapters/driven/organizations/organizations-suspensions.js";
import { CustomerController } from "./adapters/driving/web/customer.controller.js";
import { PlatformSettingsController } from "./adapters/driving/web/platform-settings.controller.js";
import { CustomerChangeService } from "./application/customer-changes.service.js";
import { CustomerCreation } from "./application/customer-creation.service.js";
import { CustomerDeletionService } from "./application/customer-deletion.service.js";
import { CustomerDirectory } from "./application/customer-directory.js";
import { PlatformSettingsService } from "./application/platform-settings.service.js";
import { CustomerBook } from "./application/ports/customer-book.js";
import {
  CustomerClosing,
  PeopleSessions,
} from "./application/ports/customer-closing.js";
import { OwnerAccounts } from "./application/ports/owner-accounts.js";
import { Suspensions } from "./application/ports/suspensions.js";

/** Binds every port to its adapter (DES-HEX-02c). */
@Module({
  imports: [AuthenticationAreaModule, OrganizationsAreaModule],
  controllers: [CustomerController, PlatformSettingsController],
  providers: [
    ConsoleLog,
    FirstVisit,
    CustomerDirectory,
    CustomerChangeService,
    CustomerCreation,
    CustomerDeletionService,
    PlatformSettingsService,
    { provide: CustomerBook, useClass: OrganizationsCustomerBook },
    { provide: OwnerAccounts, useClass: DirectoryOwnerAccounts },
    // These two classes fit as they are.
    { provide: CustomerClosing, useExisting: CustomerDeletion },
    { provide: PeopleSessions, useExisting: PlatformAccounts },
    { provide: Suspensions, useClass: OrganizationsSuspensions },
  ],
})
export class CustomersModule {}
