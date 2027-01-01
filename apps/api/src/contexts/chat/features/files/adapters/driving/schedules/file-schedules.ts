import { Injectable, type OnModuleInit } from "@nestjs/common";
import { Jobs } from "@/shared/jobs/jobs.js";
import { CleanUp } from "../../../application/clean-up.service.js";
import { StorageAudit } from "../../../application/storage-audit.js";

/** The work of files at fixed times. */
@Injectable()
export class FileSchedules implements OnModuleInit {
  constructor(
    private readonly jobs: Jobs,
    private readonly cleanUp: CleanUp,
    private readonly audit: StorageAudit,
  ) {}

  onModuleInit(): void {
    this.jobs.schedule(
      { name: "clean-up-files", pattern: "17 * * * *" },
      async () => {
        await this.cleanUp.run();
      },
    );
    this.jobs.schedule(
      { name: "audit-file-storage", pattern: "41 3 * * *" },
      async () => this.audit.run(),
    );
  }
}
