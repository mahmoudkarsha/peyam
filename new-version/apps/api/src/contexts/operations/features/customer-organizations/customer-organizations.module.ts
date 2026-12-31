import { Module } from "@nestjs/common";
import { AuthenticationAreaModule } from "@/contexts/authentication/index.js";
import { OrganizationsAreaModule } from "@/contexts/organizations/index.js";
import { ConsoleLog } from "../../shared/console-log.js";
import { FirstVisit } from "../../shared/first-visit.js";
import { AccountsPlatformUsers } from "./adapters/driven/authentication/accounts-platform-users.js";
import { OrganizationsOrganizationBook } from "./adapters/driven/organizations/organizations-organization-book.js";
import { RedisQueues } from "./adapters/driven/queues/redis-queues.js";
import { CustomerOrganizationController } from "./adapters/driving/web/customer-organization.controller.js";
import {
  PlatformOverviewController,
  PlatformUserController,
} from "./adapters/driving/web/platform-user.controller.js";
import { CustomerOrganizations } from "./application/customer-organizations.js";
import { OrganizationMeasures } from "./application/organization-measures.js";
import { PlatformOverview } from "./application/platform-overview.service.js";
import { PlatformUserService } from "./application/platform-user.service.js";
import { OrganizationBook } from "./application/ports/organization-book.js";
import { PlatformUsers } from "./application/ports/platform-users.js";
import { Queues } from "./application/ports/queues.js";

/** Binds every port to its adapter (DES-HEX-02c). */
@Module({
  imports: [AuthenticationAreaModule, OrganizationsAreaModule],
  controllers: [
    CustomerOrganizationController,
    PlatformUserController,
    PlatformOverviewController,
  ],
  providers: [
    ConsoleLog,
    FirstVisit,
    CustomerOrganizations,
    OrganizationMeasures,
    PlatformUserService,
    PlatformOverview,
    { provide: OrganizationBook, useClass: OrganizationsOrganizationBook },
    { provide: PlatformUsers, useClass: AccountsPlatformUsers },
    { provide: Queues, useClass: RedisQueues },
  ],
})
export class CustomerOrganizationsModule {}
