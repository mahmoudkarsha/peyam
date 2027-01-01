import { Injectable, type OnModuleInit } from "@nestjs/common";
import { Jobs } from "@/shared/jobs/jobs.js";
import { EraseCustomers } from "../../../application/erase-customers.js";
import { PurgeDeletedData } from "../../../application/purge-deleted-data.js";
import { RemoveOrganizations } from "../../../application/remove-organizations.js";

/** The work at fixed times. */
@Injectable()
export class DeletionSchedules implements OnModuleInit {
  constructor(
    private readonly jobs: Jobs,
    private readonly organizations: RemoveOrganizations,
    private readonly customers: EraseCustomers,
    private readonly purge: PurgeDeletedData,
  ) {}

  onModuleInit(): void {
    this.jobs.schedule(
      { name: "purge-deleted-data", pattern: "* * * * *" },
      async () => {
        await this.organizations.run();
        await this.customers.run();
        await this.purge.run();
      },
    );
    this.jobs.schedule(
      { name: "report-overdue-deletions", pattern: "0 * * * *" },
      async () => {
        await this.organizations.reportOverdue();
        await this.purge.reportOverdue();
      },
    );
  }
}
