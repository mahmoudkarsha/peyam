import { Module } from "@nestjs/common";
import { OrganizationsAreaModule } from "@/contexts/organizations/index.js";
import { ConsoleLog } from "../../shared/console-log.js";
import { FirstVisit } from "../../shared/first-visit.js";
import { AuditLogPlatformAudit } from "./adapters/driven/organizations/audit-log-platform-audit.js";
import { PlatformAuditLogController } from "./adapters/driving/web/audit-log.controller.js";
import { JobController } from "./adapters/driving/web/job.controller.js";
import { FailedJobsAdministration } from "./application/failed-jobs.service.js";
import { PlatformAudit } from "./application/ports/platform-audit.js";

/** Binds every port to its adapter (DES-HEX-02c). */
@Module({
  imports: [OrganizationsAreaModule],
  controllers: [PlatformAuditLogController, JobController],
  providers: [
    ConsoleLog,
    FirstVisit,
    FailedJobsAdministration,
    { provide: PlatformAudit, useClass: AuditLogPlatformAudit },
  ],
})
export class JobsAndReportsModule {}
