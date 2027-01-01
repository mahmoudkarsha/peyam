import { Injectable, type OnModuleInit } from "@nestjs/common";
import { Jobs } from "@/shared/jobs/jobs.js";
import { CallWatch } from "../../../application/call-watch.service.js";

/** The work at fixed times. */
@Injectable()
export class CallSchedules implements OnModuleInit {
  constructor(
    private readonly jobs: Jobs,
    private readonly watch: CallWatch,
  ) {}

  onModuleInit(): void {
    this.jobs.schedule(
      { name: "sweep-calls", pattern: "10 * * * *" },
      async () => this.watch.sweep(),
    );
  }
}
