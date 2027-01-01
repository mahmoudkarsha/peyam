import { Injectable, type OnModuleInit } from "@nestjs/common";
import { Jobs } from "@/shared/jobs/jobs.js";
import { RecordingKeeper } from "../../../application/recording-keeper.service.js";

/** The work at fixed times. */
@Injectable()
export class RecordingSchedules implements OnModuleInit {
  constructor(
    private readonly jobs: Jobs,
    private readonly keeper: RecordingKeeper,
  ) {}

  onModuleInit(): void {
    this.jobs.schedule(
      { name: "delete-old-recordings", pattern: "40 2 * * *" },
      async () => this.keeper.deleteOld(),
    );
  }
}
