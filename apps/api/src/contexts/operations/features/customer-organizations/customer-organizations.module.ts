import { Module } from "@nestjs/common";
import { AuthenticationAreaModule } from "@/contexts/authentication/index.js";
import { ChatAreaModule } from "@/contexts/chat/index.js";
import { OrganizationsAreaModule } from "@/contexts/organizations/index.js";
import { ConsoleLog } from "../../shared/console-log.js";
import { FirstVisit } from "../../shared/first-visit.js";
import { AccountsPlatformUsers } from "./adapters/driven/authentication/accounts-platform-users.js";
import { ChatPlatformActivity } from "./adapters/driven/chat/chat-platform-activity.js";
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
import { PlatformActivity } from "./application/ports/platform-activity.js";
import { PlatformUsers } from "./application/ports/platform-users.js";
import { Queues } from "./application/ports/queues.js";

/** Binds every port to its adapter (DES-HEX-02c). */
@Module({
  imports: [AuthenticationAreaModule, OrganizationsAreaModule, ChatAreaModule],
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
    { provide: PlatformActivity, useClass: ChatPlatformActivity },
    { provide: Queues, useClass: RedisQueues },
  ],
})
export class CustomerOrganizationsModule {}
