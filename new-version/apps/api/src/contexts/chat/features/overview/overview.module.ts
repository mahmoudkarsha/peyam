import { Module } from "@nestjs/common";
import { OrganizationsAreaModule } from "@/contexts/organizations/index.js";
import { FilesModule } from "../files/index.js";
import { AreaMemberCrowd } from "./adapters/driven/organizations/area-member-crowd.js";
import { DbActivity } from "./adapters/driven/persistence/db-activity.js";
import { OverviewController } from "./adapters/driving/web/overview.controller.js";
import { OverviewService } from "./application/overview.service.js";
import { Activity } from "./application/ports/activity.js";
import { MemberCrowd } from "./application/ports/member-crowd.js";

/** Binds the ports of the overview to their adapters. */
@Module({
  imports: [OrganizationsAreaModule, FilesModule],
  controllers: [OverviewController],
  providers: [
    OverviewService,
    { provide: Activity, useClass: DbActivity },
    { provide: MemberCrowd, useClass: AreaMemberCrowd },
  ],
})
export class OverviewModule {}
